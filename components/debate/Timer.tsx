'use client'

import { useState, useEffect, useRef } from 'react'

interface Props {
  durationSeconds: number
  onExpire?: () => void
  autoStart?: boolean
}

export default function DebateTimer({ durationSeconds, onExpire, autoStart = true }: Props) {
  const [remaining, setRemaining] = useState(durationSeconds)
  const [running,   setRunning]   = useState(autoStart)
  const onExpireRef = useRef(onExpire)
  onExpireRef.current = onExpire

  useEffect(() => {
    setRemaining(durationSeconds)
    setRunning(autoStart)
  }, [durationSeconds, autoStart])

  useEffect(() => {
    if (!running) return
    if (remaining <= 0) {
      setRunning(false)
      onExpireRef.current?.()
      return
    }

    const id = setInterval(() => setRemaining(r => {
      if (r <= 1) {
        clearInterval(id)
        setRunning(false)
        onExpireRef.current?.()
        return 0
      }
      return r - 1
    }), 1000)

    return () => clearInterval(id)
  }, [running])

  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60
  const pct     = (remaining / durationSeconds) * 100

  const color = remaining > durationSeconds * 0.5 ? '#22c55e'
              : remaining > durationSeconds * 0.2 ? '#f59e0b'
              : '#ef4444'

  const circumference = 2 * Math.PI * 20  // r=20

  return (
    <div className="flex items-center gap-2">
      {/* Circular progress */}
      <svg width="52" height="52" viewBox="0 0 52 52" className="-rotate-90">
        <circle cx="26" cy="26" r="20" fill="none" stroke="#1e293b" strokeWidth="4" />
        <circle
          cx="26" cy="26" r="20"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct / 100)}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.5s' }}
        />
      </svg>
      <div className="text-right">
        <p className="text-xl font-mono font-bold" style={{ color }}>
          {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </p>
        <p className="text-xs text-slate-500">remaining</p>
      </div>
    </div>
  )
}
