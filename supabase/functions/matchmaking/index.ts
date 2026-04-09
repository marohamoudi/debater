/**
 * Edge Function: matchmaking
 *
 * Handles ranked matchmaking queue:
 *  POST /matchmaking/join   — add user to queue
 *  POST /matchmaking/leave  — remove user from queue
 *  POST /matchmaking/poll   — attempt to find a match (called every ~5s by client)
 *
 * ELO range expands by 50 every 30 seconds to prevent long waits.
 * Prevents rematches with recent opponents (< 24h).
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'
import { checkRateLimit } from '../_shared/rateLimit.ts'

const INITIAL_ELO_RANGE   = 100
const ELO_EXPAND_AMOUNT   = 50
const ELO_EXPAND_INTERVAL = 30   // seconds
const MAX_ELO_RANGE       = 600
const QUEUE_TTL_MINUTES   = 5

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  )

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return unauthorized()

  const { data: { user }, error: authError } = await supabase.auth.getUser(
    authHeader.replace('Bearer ', '')
  )
  if (authError || !user) return unauthorized()

  // Rate limit: max 30 matchmaking requests per minute
  const limited = await checkRateLimit(supabase, user.id, 'matchmaking', 30, 60)
  if (limited) return rateLimited()

  const url = new URL(req.url)
  const action = url.pathname.split('/').pop()

  try {
    switch (action) {
      case 'join':   return await joinQueue(supabase, user.id, req)
      case 'leave':  return await leaveQueue(supabase, user.id)
      case 'poll':   return await pollForMatch(supabase, user.id)
      default:       return json({ error: 'Unknown action' }, 400)
    }
  } catch (err) {
    console.error('[matchmaking] Error:', err)
    return json({ error: 'Internal server error' }, 500)
  }
})

async function joinQueue(supabase: any, userId: string, req: Request) {
  const body = await req.json().catch(() => ({}))

  // Fetch user profile for ELO + ban check
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('elo_rating, is_banned, ban_expires_at')
    .eq('id', userId)
    .single()

  if (error || !profile) return json({ error: 'Profile not found' }, 404)
  if (profile.is_banned) {
    const banExpiry = profile.ban_expires_at ? new Date(profile.ban_expires_at) : null
    if (!banExpiry || banExpiry > new Date()) {
      return json({ error: 'Account is banned from ranked matchmaking' }, 403)
    }
  }

  // Upsert queue entry (idempotent)
  const { error: queueError } = await supabase
    .from('matchmaking_queue')
    .upsert({
      user_id:               userId,
      elo_rating:            profile.elo_rating,
      elo_range:             INITIAL_ELO_RANGE,
      preferred_categories:  body.preferred_categories ?? [],
      joined_at:             new Date().toISOString(),
      expires_at:            new Date(Date.now() + QUEUE_TTL_MINUTES * 60_000).toISOString(),
    }, { onConflict: 'user_id' })

  if (queueError) return json({ error: 'Failed to join queue' }, 500)

  return json({ status: 'queued', elo: profile.elo_rating })
}

async function leaveQueue(supabase: any, userId: string) {
  await supabase.from('matchmaking_queue').delete().eq('user_id', userId)
  return json({ status: 'dequeued' })
}

async function pollForMatch(supabase: any, userId: string) {
  // 1. Get caller's queue entry
  const { data: myEntry } = await supabase
    .from('matchmaking_queue')
    .select('*')
    .eq('user_id', userId)
    .single()

  if (!myEntry) return json({ status: 'not_in_queue' })

  // 2. Expand ELO range based on wait time
  const waitSeconds = (Date.now() - new Date(myEntry.joined_at).getTime()) / 1000
  const expansions  = Math.floor(waitSeconds / ELO_EXPAND_INTERVAL)
  const currentRange = Math.min(
    INITIAL_ELO_RANGE + expansions * ELO_EXPAND_AMOUNT,
    MAX_ELO_RANGE
  )

  // Update range in DB
  await supabase
    .from('matchmaking_queue')
    .update({ elo_range: currentRange })
    .eq('user_id', userId)

  // 3. Get recent opponents to exclude
  const { data: recentOpponents } = await supabase
    .from('recent_opponents')
    .select('opponent_id')
    .eq('user_id', userId)
    .gte('last_debated_at', new Date(Date.now() - 24 * 60 * 60_000).toISOString())

  const excludeIds = [
    userId,
    ...(recentOpponents?.map((r: any) => r.opponent_id) ?? [])
  ]

  // 4. Find eligible opponent in queue
  const { data: candidates } = await supabase
    .from('matchmaking_queue')
    .select('*')
    .gte('elo_rating', myEntry.elo_rating - currentRange)
    .lte('elo_rating', myEntry.elo_rating + currentRange)
    .not('user_id', 'in', `(${excludeIds.map((id: string) => `'${id}'`).join(',')})`)
    .lt('expires_at', new Date(Date.now() + QUEUE_TTL_MINUTES * 60_000).toISOString())
    .order('joined_at', { ascending: true })
    .limit(5)

  if (!candidates || candidates.length === 0) {
    return json({ status: 'waiting', wait_seconds: Math.round(waitSeconds), elo_range: currentRange })
  }

  // 5. Pick the oldest-waiting candidate to be fair
  const opponent = candidates[0]

  // 6. Create debate atomically by removing both from queue first
  const { error: removeError } = await supabase
    .from('matchmaking_queue')
    .delete()
    .in('user_id', [userId, opponent.user_id])

  if (removeError) {
    // Another process beat us — try again next poll
    return json({ status: 'waiting', wait_seconds: Math.round(waitSeconds) })
  }

  // 7. Pick a random topic
  const { data: topic } = await supabase
    .from('topics')
    .select('id')
    .eq('is_active', true)
    .order('usage_count', { ascending: true })
    .limit(10)

  const topicId = topic?.[Math.floor(Math.random() * (topic?.length ?? 1))]?.id

  // 8. Randomly assign sides
  const [proId, conId] = Math.random() > 0.5
    ? [userId, opponent.user_id]
    : [opponent.user_id, userId]

  // 9. Create debate record
  const { data: debate, error: debateError } = await supabase
    .from('debates')
    .insert({
      topic_id:       topicId,
      mode:           'ranked',
      status:         'active',
      pro_user_id:    proId,
      con_user_id:    conId,
      pro_elo_before: proId === userId ? myEntry.elo_rating : opponent.elo_rating,
      con_elo_before: conId === userId ? myEntry.elo_rating : opponent.elo_rating,
      started_at:     new Date().toISOString(),
    })
    .select()
    .single()

  if (debateError) {
    console.error('Failed to create debate:', debateError)
    return json({ error: 'Failed to create match' }, 500)
  }

  // 10. Track recent opponents
  await Promise.all([
    supabase.from('recent_opponents').upsert(
      { user_id: userId, opponent_id: opponent.user_id, last_debated_at: new Date().toISOString(), debate_count: 1 },
      { onConflict: 'user_id,opponent_id' }
    ),
    supabase.from('recent_opponents').upsert(
      { user_id: opponent.user_id, opponent_id: userId, last_debated_at: new Date().toISOString(), debate_count: 1 },
      { onConflict: 'user_id,opponent_id' }
    ),
  ])

  return json({ status: 'matched', debate_id: debate.id, side: proId === userId ? 'pro' : 'con' })
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function unauthorized() { return json({ error: 'Unauthorized' }, 401) }
function rateLimited()  { return json({ error: 'Too many requests' }, 429) }
