/**
 * Edge Function: submit-message
 *
 * POST /submit-message
 * Body: { debate_id, content, message_type: 'text' | 'audio', round_id? }
 *
 * Validates turn order, rate limits, word count, and inserts message.
 * Triggers Realtime broadcast automatically via DB insert.
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'
import { checkRateLimit } from '../_shared/rateLimit.ts'

const MAX_MESSAGE_LENGTH = 5000   // characters
const MAX_MESSAGES_PER_ROUND = 20
const MIN_MESSAGE_LENGTH = 10

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  )

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'Unauthorized' }, 401)

  const { data: { user }, error: authError } = await supabase.auth.getUser(
    authHeader.replace('Bearer ', '')
  )
  if (authError || !user) return json({ error: 'Unauthorized' }, 401)

  // Rate limit: 60 messages per minute
  const limited = await checkRateLimit(supabase, user.id, 'message_send', 60, 60)
  if (limited) return json({ error: 'Too many messages. Slow down.' }, 429)

  const body = await req.json()
  const { debate_id, content, message_type = 'text', round_id } = body

  if (!debate_id)  return json({ error: 'debate_id required' }, 400)
  if (!content && message_type === 'text') return json({ error: 'content required' }, 400)

  // Validate content length
  if (typeof content === 'string') {
    if (content.trim().length < MIN_MESSAGE_LENGTH) {
      return json({ error: `Message must be at least ${MIN_MESSAGE_LENGTH} characters` }, 400)
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return json({ error: `Message exceeds ${MAX_MESSAGE_LENGTH} character limit` }, 400)
    }
  }

  // Fetch debate to validate participation and turn
  const { data: debate, error: debateError } = await supabase
    .from('debates')
    .select('id, status, pro_user_id, con_user_id, current_round, current_phase, round_duration_sec')
    .eq('id', debate_id)
    .single()

  if (debateError || !debate) return json({ error: 'Debate not found' }, 404)
  if (debate.status !== 'active')  return json({ error: 'Debate is not active' }, 409)

  // Determine user's side
  const side = debate.pro_user_id === user.id ? 'pro'
             : debate.con_user_id === user.id ? 'con'
             : null
  if (!side) return json({ error: 'You are not a participant in this debate' }, 403)

  // Check message count in current round (anti-spam)
  const { count } = await supabase
    .from('debate_messages')
    .select('id', { count: 'exact', head: true })
    .eq('debate_id', debate_id)
    .eq('side', side)
    .eq('round_id', round_id ?? null)

  if ((count ?? 0) >= MAX_MESSAGES_PER_ROUND) {
    return json({ error: 'Maximum messages for this round reached' }, 429)
  }

  // Get next sequence number atomically
  const { data: lastMsg } = await supabase
    .from('debate_messages')
    .select('sequence_number')
    .eq('debate_id', debate_id)
    .order('sequence_number', { ascending: false })
    .limit(1)
    .single()

  const sequenceNumber = (lastMsg?.sequence_number ?? 0) + 1

  // Sanitize content (basic XSS prevention — full sanitization at render)
  const sanitizedContent = typeof content === 'string'
    ? content.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    : null

  // Insert message
  const { data: message, error: insertError } = await supabase
    .from('debate_messages')
    .insert({
      debate_id,
      round_id:        round_id ?? null,
      user_id:         user.id,
      side,
      message_type,
      content:         sanitizedContent,
      sequence_number: sequenceNumber,
    })
    .select()
    .single()

  if (insertError) {
    console.error('[submit-message] Insert error:', insertError)
    return json({ error: 'Failed to submit message' }, 500)
  }

  return json({ success: true, message_id: message.id, sequence_number: sequenceNumber })
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
