'use client'

/**
 * AudioRecorder — captures microphone audio using Web Audio API,
 * uploads via the upload-audio Edge Function, and shows transcript.
 */

import { useState, useRef, useEffect } from 'react'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'

interface Props {
  debateId:   string
  roundId?:   string
  onComplete: (transcript: string | null) => void
}

type RecordingState = 'idle' | 'permission' | 'recording' | 'uploading' | 'done' | 'error'

export default function AudioRecorder({ debateId, roundId, onComplete }: Props) {
  const supabase    = getSupabaseBrowserClient()
  const [state,     setState]     = useState<RecordingState>('idle')
  const [duration,  setDuration]  = useState(0)
  const [transcript,setTranscript]= useState<string | null>(null)
  const [error,     setError]     = useState<string | null>(null)
  const [volume,    setVolume]    = useState(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef        = useRef<Blob[]>([])
  const streamRef        = useRef<MediaStream | null>(null)
  const timerRef         = useRef<ReturnType<typeof setInterval> | null>(null)
  const analyserRef      = useRef<AnalyserNode | null>(null)
  const animFrameRef     = useRef<number | null>(null)

  const MAX_DURATION = 300  // 5 minutes

  useEffect(() => () => cleanup(), [])

  function cleanup() {
    if (timerRef.current)    clearInterval(timerRef.current)
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
  }

  async function startRecording() {
    setState('permission')
    setError(null)

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 }
      })
    } catch (err: any) {
      setError('Microphone access denied. Please enable it in your browser settings.')
      setState('error')
      return
    }

    streamRef.current = stream
    chunksRef.current = []

    // Volume analyser
    const audioCtx  = new AudioContext()
    const source    = audioCtx.createMediaStreamSource(stream)
    const analyser  = audioCtx.createAnalyser()
    analyser.fftSize = 256
    source.connect(analyser)
    analyserRef.current = analyser

    function trackVolume() {
      const data = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteFrequencyData(data)
      const avg = data.reduce((a, b) => a + b, 0) / data.length
      setVolume(Math.min(100, avg * 2))
      animFrameRef.current = requestAnimationFrame(trackVolume)
    }
    trackVolume()

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm'

    const recorder = new MediaRecorder(stream, { mimeType })
    mediaRecorderRef.current = recorder

    recorder.ondataavailable = e => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }

    recorder.onstop = async () => {
      cleanup()
      const blob = new Blob(chunksRef.current, { type: mimeType })
      await uploadAudio(blob, mimeType)
    }

    recorder.start(1000) // collect chunks every second
    setState('recording')
    setDuration(0)

    timerRef.current = setInterval(() => {
      setDuration(d => {
        if (d >= MAX_DURATION - 1) {
          stopRecording()
          return MAX_DURATION
        }
        return d + 1
      })
    }, 1000)
  }

  function stopRecording() {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
      setState('uploading')
    }
    if (timerRef.current) clearInterval(timerRef.current)
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
  }

  async function uploadAudio(blob: Blob, mimeType: string) {
    setState('uploading')

    const ext = mimeType.includes('webm') ? 'webm' : 'ogg'
    const file = new File([blob], `recording.${ext}`, { type: mimeType })

    const { data: { session } } = await supabase.auth.getSession()
    const token = session?.access_token ?? ''

    const form = new FormData()
    form.append('debate_id', debateId)
    if (roundId) form.append('round_id', roundId)
    form.append('audio', file)

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/upload-audio`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body:   form,
        }
      )

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error ?? 'Upload failed')
      }

      const data = await res.json()
      setTranscript(data.transcript ?? null)
      setState('done')
      onComplete(data.transcript ?? null)
    } catch (err: any) {
      setError(err.message ?? 'Upload failed')
      setState('error')
    }
  }

  const minutes = Math.floor(duration / 60)
  const seconds = duration % 60

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      {state === 'idle' && (
        <button
          onClick={startRecording}
          className="w-full flex items-center justify-center gap-3 py-4 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold transition-colors"
        >
          <span className="text-xl">🎙️</span>
          Start Recording
        </button>
      )}

      {state === 'permission' && (
        <div className="text-center py-4 text-slate-400">
          <div className="w-8 h-8 border-2 border-indigo-500 rounded-full border-t-transparent animate-spin mx-auto mb-2" />
          Requesting microphone access...
        </div>
      )}

      {state === 'recording' && (
        <div>
          {/* Waveform visualizer */}
          <div className="flex items-center justify-center gap-0.5 h-12 mb-4">
            {Array.from({ length: 20 }).map((_, i) => (
              <div
                key={i}
                className="w-1.5 bg-red-500 rounded-full recording-pulse transition-all duration-75"
                style={{
                  height: `${Math.max(8, (volume / 100) * 48 * (0.5 + Math.random() * 0.5))}px`,
                  animationDelay: `${i * 50}ms`,
                }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-red-500 rounded-full recording-pulse" />
              <span className="text-sm font-semibold text-red-400">RECORDING</span>
            </div>
            <span className="font-mono text-slate-300">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </span>
          </div>

          <button
            onClick={stopRecording}
            className="w-full py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-medium transition-colors"
          >
            Stop & Send
          </button>
          <p className="text-xs text-slate-500 text-center mt-2">Max {MAX_DURATION / 60} minutes</p>
        </div>
      )}

      {state === 'uploading' && (
        <div className="text-center py-4">
          <div className="w-8 h-8 border-2 border-indigo-500 rounded-full border-t-transparent animate-spin mx-auto mb-2" />
          <p className="text-sm text-slate-400">Uploading & transcribing...</p>
        </div>
      )}

      {state === 'done' && (
        <div>
          <div className="flex items-center gap-2 text-green-400 mb-2">
            <span>✓</span>
            <span className="text-sm font-medium">Audio sent</span>
          </div>
          {transcript && (
            <div className="bg-slate-800 rounded-lg p-3 text-sm text-slate-300">
              <p className="text-xs text-slate-500 mb-1">Transcript:</p>
              {transcript}
            </div>
          )}
          <button
            onClick={() => { setState('idle'); setTranscript(null); setDuration(0) }}
            className="btn-secondary w-full mt-3 text-sm"
          >
            Record Another
          </button>
        </div>
      )}

      {state === 'error' && (
        <div>
          <div className="bg-red-950 border border-red-800 rounded-lg p-3 text-red-400 text-sm mb-3">
            {error}
          </div>
          <button
            onClick={() => setState('idle')}
            className="btn-secondary w-full text-sm"
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  )
}
