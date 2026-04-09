'use client'

import type { DebateMessage } from '@/types/database'

interface Props {
  message:       DebateMessage
  isOwnMessage:  boolean
  proProfile:    any
  conProfile:    any
}

export default function MessageBubble({ message, isOwnMessage, proProfile, conProfile }: Props) {
  const isProSide = message.side === 'pro'
  const profile   = isProSide ? proProfile : conProfile
  const name      = profile?.display_name ?? profile?.username ?? message.side.toUpperCase()
  const initial   = name.charAt(0).toUpperCase()
  const text      = message.transcript ?? message.content ?? ''

  return (
    <div className={`flex gap-3 message-enter ${isProSide ? '' : 'flex-row-reverse'}`}>
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${
        isProSide ? 'bg-blue-600' : 'bg-red-600'
      }`}>
        {initial}
      </div>

      {/* Bubble */}
      <div className={`max-w-[75%] ${isProSide ? 'items-start' : 'items-end'} flex flex-col gap-1`}>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">{name}</span>
          <span className={`text-xs font-semibold ${isProSide ? 'text-blue-400' : 'text-red-400'}`}>
            {isProSide ? 'PRO' : 'CON'}
          </span>
          {isOwnMessage && <span className="text-xs text-slate-600">(You)</span>}
        </div>

        <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          isProSide
            ? 'bg-blue-950 border border-blue-900 text-blue-50 rounded-tl-sm'
            : 'bg-red-950 border border-red-900 text-red-50 rounded-tr-sm'
        }`}>
          {message.message_type === 'audio' && !message.transcript ? (
            <div className="flex items-center gap-2 text-slate-400">
              <span>🎙️</span>
              <span className="italic text-xs">Voice message (transcription pending)</span>
            </div>
          ) : message.message_type === 'audio' && message.transcript ? (
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="text-xs opacity-60">🎙️</span>
                <span className="text-xs opacity-60">Voice message</span>
                {message.transcript_confidence && (
                  <span className="text-xs opacity-40">
                    {Math.round(message.transcript_confidence * 100)}% confidence
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap">{text}</p>
            </div>
          ) : (
            <p className="whitespace-pre-wrap">{text}</p>
          )}
        </div>

        <span className="text-xs text-slate-600">
          {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  )
}
