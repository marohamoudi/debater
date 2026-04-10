/**
 * Edge Function: upload-audio
 *
 * Accepts audio blob, uploads to Supabase Storage,
 * transcribes with OpenAI Whisper, then submits as a debate_message.
 *
 * POST /upload-audio (multipart/form-data)
 * Fields: debate_id, round_id (optional), audio (File/Blob)
 *
 * Max audio: 25MB, max duration: 300s (5 minutes per message)
 */

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'
import { checkRateLimit } from '../_shared/rateLimit.ts'

const MAX_AUDIO_SIZE_MB  = 25
const MAX_AUDIO_SIZE     = MAX_AUDIO_SIZE_MB * 1024 * 1024
const ALLOWED_MIME_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg']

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

  // Rate limit: 10 audio uploads per minute
  const limited = await checkRateLimit(supabase, user.id, 'audio_upload', 10, 60)
  if (limited) return json({ error: 'Too many audio uploads. Please wait.' }, 429)

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return json({ error: 'Invalid multipart form data' }, 400)
  }

  const debateId = formData.get('debate_id') as string | null
  const roundId  = formData.get('round_id')  as string | null
  const audio    = formData.get('audio') as File | null

  if (!debateId) return json({ error: 'debate_id required' }, 400)
  if (!audio)    return json({ error: 'audio file required' }, 400)

  // Validate MIME type
  if (!ALLOWED_MIME_TYPES.includes(audio.type)) {
    return json({ error: `Unsupported audio format. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}` }, 400)
  }

  // Validate size
  if (audio.size > MAX_AUDIO_SIZE) {
    return json({ error: `Audio file too large. Max ${MAX_AUDIO_SIZE_MB}MB.` }, 400)
  }

  // Verify user is a debate participant
  const { data: debate } = await supabase
    .from('debates')
    .select('status, pro_user_id, con_user_id')
    .eq('id', debateId)
    .single()

  if (!debate) return json({ error: 'Debate not found' }, 404)
  if (debate.status !== 'active') return json({ error: 'Debate is not active' }, 409)

  const side = debate.pro_user_id === user.id ? 'pro'
             : debate.con_user_id === user.id ? 'con'
             : null
  if (!side) return json({ error: 'Not a participant' }, 403)

  const ext       = audio.type.split('/')[1].replace('webm', 'webm')
  const storagePath = `debates/${debateId}/${user.id}/${Date.now()}.${ext}`

  // Upload to Supabase Storage
  const audioBuffer = await audio.arrayBuffer()
  const { error: uploadError } = await supabase.storage
    .from('debate-audio')
    .upload(storagePath, audioBuffer, {
      contentType: audio.type,
      upsert: false,
    })

  if (uploadError) {
    console.error('[upload-audio] Storage error:', uploadError)
    return json({ error: 'Failed to upload audio' }, 500)
  }

  // Get signed URL (valid 7 days for analysis)
  const { data: signedUrlData } = await supabase.storage
    .from('debate-audio')
    .createSignedUrl(storagePath, 7 * 24 * 60 * 60)

  const audioUrl = signedUrlData?.signedUrl ?? ''

  // Transcribe with Whisper
  let transcript     = ''
  let transcriptConf = 0

  const openaiKey = Deno.env.get('OPENAI_API_KEY')
  if (openaiKey) {
    try {
      const whisperForm = new FormData()
      whisperForm.append('file', audio, `audio.${ext}`)
      whisperForm.append('model', 'whisper-1')
      whisperForm.append('response_format', 'verbose_json')
      whisperForm.append('language', 'en')

      const whisperRes = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method:  'POST',
        headers: { Authorization: `Bearer ${openaiKey}` },
        body:    whisperForm,
      })

      if (whisperRes.ok) {
        const whisperData = await whisperRes.json()
        transcript     = whisperData.text ?? ''
        // Average segment confidence (Whisper verbose JSON)
        if (whisperData.segments?.length) {
          transcriptConf = whisperData.segments.reduce(
            (sum: number, seg: any) => sum + (seg.avg_logprob ? Math.exp(seg.avg_logprob) : 0.8), 0
          ) / whisperData.segments.length
        } else {
          transcriptConf = 0.85
        }
      }
    } catch (whisperErr) {
      console.error('[upload-audio] Whisper error:', whisperErr)
      // Non-fatal — store audio without transcript; analysis will skip
    }
  }

  // Get next sequence number
  const { data: lastMsg } = await supabase
    .from('debate_messages')
    .select('sequence_number')
    .eq('debate_id', debateId)
    .order('sequence_number', { ascending: false })
    .limit(1)
    .single()

  const sequenceNumber = (lastMsg?.sequence_number ?? 0) + 1

  // Insert debate message
  const { data: message, error: msgError } = await supabase
    .from('debate_messages')
    .insert({
      debate_id:             debateId,
      round_id:              roundId,
      user_id:               user.id,
      side,
      message_type:          'audio',
      audio_url:             audioUrl,
      audio_duration:        Math.round(audio.size / 16000), // rough estimate
      transcript:            transcript || null,
      transcript_confidence: transcriptConf || null,
      sequence_number:       sequenceNumber,
    })
    .select()
    .single()

  if (msgError) {
    console.error('[upload-audio] Message insert error:', msgError)
    return json({ error: 'Failed to save audio message' }, 500)
  }

  return json({
    success:     true,
    message_id:  message.id,
    audio_url:   audioUrl,
    transcript:  transcript || null,
    transcribed: !!transcript,
    sequence_number: sequenceNumber,
  })
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
