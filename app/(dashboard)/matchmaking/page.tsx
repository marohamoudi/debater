'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'

type MatchState = 'idle' | 'searching' | 'matched'

export default function MatchmakingPage() {
  const router   = useRouter()
  const supabase = getSupabaseBrowserClient()

  const [state,      setState]      = useState<MatchState>('idle')
  const [waitTime,   setWaitTime]   = useState(0)
  const [eloRange,   setEloRange]   = useState(100)
  const [error,      setError]      = useState<string | null>(null)
  const [categories, setCategories] = useState<string[]>([])

  const pollRef    = useRef<ReturnType<typeof setInterval> | null>(null)
  const timerRef   = useRef<ReturnType<typeof setInterval> | null>(null)

  async function getToken() {
    const { data: { session } } = await supabase.auth.getSession()
    return session?.access_token ?? ''
  }

  async function joinQueue() {
    setError(null)
    setState('searching')
    setWaitTime(0)

    const token = await getToken()
    const res   = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/matchmaking/join`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ preferred_categories: categories }),
      }
    )

    if (!res.ok) {
      const data = await res.json()
      setError(data.error ?? 'Failed to join queue')
      setState('idle')
      return
    }

    // Start timer
    timerRef.current = setInterval(() => setWaitTime(t => t + 1), 1000)

    // Poll every 4 seconds
    pollRef.current = setInterval(pollForMatch, 4000)
  }

  async function pollForMatch() {
    const token = await getToken()
    const res   = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/matchmaking/poll`,
      {
        method:  'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    )
    if (!res.ok) return

    const data = await res.json()

    if (data.status === 'matched') {
      cleanup()
      setState('matched')
      setTimeout(() => router.push(`/debate/${data.debate_id}`), 1500)
    } else if (data.elo_range) {
      setEloRange(data.elo_range)
    }
  }

  async function leaveQueue() {
    cleanup()
    setState('idle')
    const token = await getToken()
    await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/matchmaking/leave`,
      { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
    )
  }

  function cleanup() {
    if (pollRef.current)  clearInterval(pollRef.current)
    if (timerRef.current) clearInterval(timerRef.current)
    pollRef.current  = null
    timerRef.current = null
  }

  useEffect(() => () => cleanup(), [])

  const minutes = Math.floor(waitTime / 60)
  const seconds = waitTime % 60
  const timeStr = `${minutes}:${String(seconds).padStart(2, '0')}`

  const CATEGORIES = ['technology', 'politics', 'ethics', 'science', 'economics', 'education', 'society', 'philosophy']

  return (
    <div className="max-w-lg mx-auto pt-8">
      <h1 className="text-2xl font-bold mb-2">Ranked Matchmaking</h1>
      <p className="text-slate-400 mb-8">Get matched with a debater near your skill level.</p>

      {state === 'idle' && (
        <div className="space-y-6">
          {/* Category filter */}
          <div className="debate-card">
            <h3 className="font-medium mb-3">Preferred Categories (optional)</h3>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategories(prev =>
                    prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
                  )}
                  className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${
                    categories.includes(cat)
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            {categories.length > 0 && (
              <button
                onClick={() => setCategories([])}
                className="text-xs text-slate-500 hover:text-slate-400 mt-2"
              >
                Clear all
              </button>
            )}
          </div>

          {error && (
            <div className="bg-red-950 border border-red-800 rounded-lg px-4 py-3 text-red-400 text-sm">
              {error}
            </div>
          )}

          <button onClick={joinQueue} className="btn-primary w-full py-4 text-lg">
            Find Match
          </button>
        </div>
      )}

      {state === 'searching' && (
        <div className="debate-card text-center py-12">
          {/* Animated spinner */}
          <div className="relative w-24 h-24 mx-auto mb-6">
            <div className="absolute inset-0 border-4 border-slate-700 rounded-full" />
            <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin" />
            <div className="absolute inset-4 border-4 border-purple-500 rounded-full border-t-transparent animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
          </div>

          <p className="text-xl font-semibold mb-1">Searching for opponent...</p>
          <p className="text-slate-400 text-3xl font-mono mb-4">{timeStr}</p>

          <div className="text-sm text-slate-500 space-y-1 mb-6">
            <p>ELO range: ±{eloRange}</p>
            <p className="text-xs">Range expands every 30s if no match found</p>
          </div>

          <button onClick={leaveQueue} className="btn-secondary">
            Cancel Search
          </button>
        </div>
      )}

      {state === 'matched' && (
        <div className="debate-card text-center py-12">
          <div className="text-6xl mb-4 animate-bounce">⚡</div>
          <p className="text-2xl font-bold text-green-400 mb-2">Match Found!</p>
          <p className="text-slate-400">Preparing your debate arena...</p>
          <div className="mt-4 h-1 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-green-500 animate-pulse rounded-full" style={{ width: '75%' }} />
          </div>
        </div>
      )}
    </div>
  )
}
