/**
 * Edge Function: analyze-debate
 *
 * Called when a debate ends. Sends the full transcript to Claude,
 * receives structured JSON analysis, stores result, triggers ELO update.
 *
 * POST /analyze-debate  { debate_id: string }
 *
 * Only callable by authenticated participants or service role.
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.24.3'
import { corsHeaders } from '../_shared/cors.ts'
import { buildDebateAnalysisPrompt } from '../_shared/prompts.ts'
import { calculateElo } from '../_shared/elo.ts'

const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY')! })

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  )

  const { debate_id } = await req.json()
  if (!debate_id) return json({ error: 'debate_id required' }, 400)

  try {
    // 1. Fetch debate with full transcript
    const { data: debate, error: debateError } = await supabase
      .from('debates')
      .select(`
        *,
        topic:topics(title, description, category),
        pro_profile:profiles!pro_user_id(id, username, display_name),
        con_profile:profiles!con_user_id(id, username, display_name),
        messages:debate_messages(
          id, side, content, transcript, sequence_number, created_at, message_type
        )
      `)
      .eq('id', debate_id)
      .single()

    if (debateError || !debate) return json({ error: 'Debate not found' }, 404)
    if (debate.status === 'analyzing' || debate.status === 'completed') {
      return json({ error: 'Debate already analyzed' }, 409)
    }

    // 2. Mark as analyzing
    await supabase
      .from('debates')
      .update({ status: 'analyzing' })
      .eq('id', debate_id)

    // 3. Build transcript for Claude
    const messages = (debate.messages ?? [])
      .filter((m: any) => !m.is_deleted && (m.content || m.transcript))
      .sort((a: any, b: any) => a.sequence_number - b.sequence_number)

    const transcript = messages.map((m: any) => ({
      side:    m.side,
      speaker: m.side === 'pro' ? debate.pro_profile?.username : debate.con_profile?.username,
      text:    m.transcript ?? m.content,
      type:    m.message_type,
    }))

    const topicTitle = debate.topic?.title ?? debate.custom_topic ?? 'Unknown topic'

    // 4. Call Claude for analysis
    const prompt = buildDebateAnalysisPrompt({
      topic:       topicTitle,
      category:    debate.topic?.category ?? 'general',
      pro_speaker: debate.pro_profile?.username ?? 'Pro Debater',
      con_speaker: debate.con_profile?.username ?? 'Con Debater',
      transcript,
    })

    const claudeResponse = await anthropic.messages.create({
      model:      'claude-opus-4-6',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
      system: `You are an expert, unbiased debate judge with deep knowledge of logic, rhetoric, and fact-checking.
You must evaluate debates objectively without regard to the political or ideological position argued.
You always return valid JSON matching the exact schema requested.
You never add commentary outside the JSON block.`,
    })

    const rawContent = claudeResponse.content[0].type === 'text'
      ? claudeResponse.content[0].text
      : ''

    // 5. Parse JSON response
    const jsonMatch = rawContent.match(/```json\s*([\s\S]*?)\s*```/) ??
                      rawContent.match(/(\{[\s\S]*\})/)
    if (!jsonMatch) {
      throw new Error('Claude returned invalid JSON structure')
    }

    const analysis: DebateAnalysis = JSON.parse(jsonMatch[1])

    // 6. Calculate ELO changes
    const proElo  = debate.pro_elo_before ?? 1200
    const conElo  = debate.con_elo_before ?? 1200
    const kFactor = determineKFactor(Math.max(proElo, conElo))

    let proResult: 'win' | 'loss' | 'draw' = 'draw'
    let conResult: 'win' | 'loss' | 'draw' = 'draw'

    if (analysis.winner === 'pro') {
      proResult = 'win'; conResult = 'loss'
    } else if (analysis.winner === 'con') {
      proResult = 'loss'; conResult = 'win'
    }

    const { newRatingA: proEloAfter, newRatingB: conEloAfter } = calculateElo(
      proElo, conElo, proResult, kFactor
    )

    const winnerId = analysis.winner === 'pro'
      ? debate.pro_user_id
      : analysis.winner === 'con'
        ? debate.con_user_id
        : null

    // 7. Insert debate result
    const { error: resultError } = await supabase.from('debate_results').insert({
      debate_id,
      winner_side:         analysis.winner === 'draw' ? null : analysis.winner,
      winner_user_id:      winnerId,
      winner_reasoning:    analysis.winner_reasoning,
      pro_score:           analysis.scores.pro.total,
      con_score:           analysis.scores.con.total,
      pro_score_breakdown: analysis.scores.pro.breakdown,
      con_score_breakdown: analysis.scores.con.breakdown,
      pro_summary:         analysis.summaries.pro,
      con_summary:         analysis.summaries.con,
      debate_summary:      analysis.summaries.overall,
      pro_fallacies:       analysis.fallacies.pro,
      con_fallacies:       analysis.fallacies.con,
      fact_checks:         analysis.fact_checks,
      pro_elo_change:      proEloAfter - proElo,
      con_elo_change:      conEloAfter - conElo,
      pro_elo_after:       proEloAfter,
      con_elo_after:       conEloAfter,
      ai_model_version:    claudeResponse.model,
      analysis_tokens_used: claudeResponse.usage.input_tokens + claudeResponse.usage.output_tokens,
    })

    if (resultError) throw new Error(`Failed to insert result: ${resultError.message}`)

    // 8. Log ELO history
    const eloLogs = []
    if (debate.pro_user_id) {
      eloLogs.push({
        user_id:      debate.pro_user_id,
        debate_id,
        elo_before:   proElo,
        elo_after:    proEloAfter,
        k_factor:     kFactor,
        opponent_elo: conElo,
        result:       proResult,
      })
    }
    if (debate.con_user_id) {
      eloLogs.push({
        user_id:      debate.con_user_id,
        debate_id,
        elo_before:   conElo,
        elo_after:    conEloAfter,
        k_factor:     kFactor,
        opponent_elo: proElo,
        result:       conResult,
      })
    }

    if (eloLogs.length > 0) {
      await supabase.from('elo_history').insert(eloLogs)
    }

    // 9. Update debate status to completed
    await supabase
      .from('debates')
      .update({ status: 'completed', ended_at: new Date().toISOString() })
      .eq('id', debate_id)

    return json({
      success: true,
      debate_id,
      winner:  analysis.winner,
      pro_score: analysis.scores.pro.total,
      con_score: analysis.scores.con.total,
      pro_elo_change: proEloAfter - proElo,
      con_elo_change: conEloAfter - conElo,
    })

  } catch (err) {
    console.error('[analyze-debate] Error:', err)
    // Revert status to active so it can be retried
    await supabase
      .from('debates')
      .update({ status: 'active' })
      .eq('id', debate_id)
    return json({ error: String(err) }, 500)
  }
})

function determineKFactor(elo: number): number {
  if (elo < 1400) return 32   // new players
  if (elo < 2000) return 24   // intermediate
  return 16                   // high-rated — smaller swings
}

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
interface DebateAnalysis {
  winner: 'pro' | 'con' | 'draw'
  winner_reasoning: string
  summaries: {
    pro: string
    con: string
    overall: string
  }
  scores: {
    pro: { total: number; breakdown: ScoreBreakdown }
    con: { total: number; breakdown: ScoreBreakdown }
  }
  fallacies: {
    pro: Fallacy[]
    con: Fallacy[]
  }
  fact_checks: FactCheck[]
}

interface ScoreBreakdown {
  logic:     number
  evidence:  number
  clarity:   number
  rhetoric:  number
  rebuttal:  number
}

interface Fallacy {
  name:        string
  description: string
  quote:       string
  severity:    'low' | 'medium' | 'high'
}

interface FactCheck {
  claim:       string
  speaker:     string
  verdict:     'accurate' | 'inaccurate' | 'misleading' | 'unverifiable'
  explanation: string
  source:      string | null
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
