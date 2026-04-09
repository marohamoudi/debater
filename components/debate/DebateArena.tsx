'use client'

/**
 * DebateArena — the live debate interface.
 *
 * Responsibilities:
 * - Subscribes to Supabase Realtime for messages + debate state changes
 * - Manages turn timer countdown
 * - Handles text + audio message submission
 * - Shows round/phase information
 * - Triggers AI analysis when debate ends
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import type { Debate, DebateMessage, DebaterSide } from '@/types/database'
import DebateTimer from './Timer'
import AudioRecorder from './AudioRecorder'
import MessageBubble from './MessageBubble'

interface Props {
  debate:          Debate & { topic: any; pro_profile: any; con_profile: any }
  currentUserId:   string
  userSide:        'pro' | 'con' | 'spectator'
  initialMessages: DebateMessage[]
}

export default function DebateArena({ debate, currentUserId, userSide, initialMessages }: Props) {
  const router   = useRouter()
  const supabase = getSupabaseBrowserClient()

  const [messages,    setMessages]    = useState<DebateMessage[]>(initialMessages)
  const [inputText,   setInputText]   = useState('')
  const [sending,     setSending]     = useState(false)
  const [debateState, setDebateState] = useState(debate)
  const [forfeiting,  setForfeiting]  = useState(false)
  const [inputMode,   setInputMode]   = useState<'text' | 'audio'>('text')

  const bottomRef     = useRef<HTMLDivElement>(null)
  const textareaRef   = useRef<HTMLTextAreaElement>(null)

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  // Supabase Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel(`debate:${debate.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'debate_messages', filter: `debate_id=eq.${debate.id}` },
        payload => {
          const msg = payload.new as DebateMessage
          setMessages(prev => {
            if (prev.find(m => m.id === msg.id)) return prev
            return [...prev, msg]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'debates', filter: `id=eq.${debate.id}` },
        payload => {
          const updated = payload.new as Debate
          setDebateState(prev => ({ ...prev, ...updated }))
          if (updated.status === 'completed' || updated.status === 'analyzing') {
            router.push(`/debate/${debate.id}/results`)
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [debate.id, supabase, router])

  async function getAuthHeader(): Promise<string> {
    const { data: { session } } = await supabase.auth.getSession()
    return `Bearer ${session?.access_token ?? ''}`
  }

  const sendTextMessage = useCallback(async () => {
    const content = inputText.trim()
    if (!content || sending || userSide === 'spectator') return

    setSending(true)
    setInputText('')

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/submit-message`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization:  await getAuthHeader(),
          },
          body: JSON.stringify({ debate_id: debate.id, content, message_type: 'text' }),
        }
      )

      if (!res.ok) {
        const err = await res.json()
        console.error('Message send failed:', err.error)
        setInputText(content) // restore on failure
      }
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }, [inputText, sending, userSide, debate.id])

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendTextMessage()
    }
  }

  async function handleForfeit() {
    if (!confirm('Are you sure you want to forfeit this debate? You will receive an ELO penalty.')) return
    setForfeiting(true)

    await supabase
      .from('debates')
      .update({ status: 'forfeited', ended_at: new Date().toISOString() })
      .eq('id', debate.id)
  }

  async function endDebate() {
    if (userSide === 'spectator') return
    await supabase
      .from('debates')
      .update({ status: 'analyzing', ended_at: new Date().toISOString() })
      .eq('id', debate.id)

    // Trigger AI analysis
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/analyze-debate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: await getAuthHeader() },
        body:   JSON.stringify({ debate_id: debate.id }),
      }
    )
    if (!res.ok) console.error('Analysis trigger failed')
  }

  const isMyTurn   = userSide !== 'spectator'  // simplified — full turn logic in store
  const proProfile = (debate as any).pro_profile
  const conProfile = (debate as any).con_profile
  const topic      = (debate as any).topic

  return (
    <div className="flex flex-col h-[calc(100vh-theme(spacing.16))] max-w-5xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4 mb-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-indigo-400 bg-indigo-950 border border-indigo-900 px-2 py-0.5 rounded capitalize">
              {debate.mode}
            </span>
            {topic?.category && (
              <span className="text-xs text-slate-500 capitalize">{topic.category}</span>
            )}
          </div>
          {userSide !== 'spectator' && (
            <button
              onClick={handleForfeit}
              disabled={forfeiting}
              className="text-xs text-red-500 hover:text-red-400 border border-red-900 hover:border-red-800 px-2 py-1 rounded transition-colors"
            >
              Forfeit
            </button>
          )}
        </div>

        <h1 className="text-lg font-semibold">
          {topic?.title ?? debate.custom_topic ?? 'Debate in progress'}
        </h1>

        {/* Player cards */}
        <div className="flex items-center gap-3 mt-3">
          <PlayerBadge profile={proProfile} side="pro" isUser={userSide === 'pro'} />
          <span className="text-slate-600 text-sm font-medium">VS</span>
          <PlayerBadge profile={conProfile} side="con" isUser={userSide === 'con'} />
          <div className="ml-auto">
            <DebateTimer
              durationSeconds={debate.round_duration_sec}
              onExpire={endDebate}
            />
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-2">
        {messages.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p className="text-4xl mb-3">🎙️</p>
            <p>The debate has started. Make your opening statement!</p>
          </div>
        )}
        {messages.map(msg => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isOwnMessage={msg.user_id === currentUserId}
            proProfile={proProfile}
            conProfile={conProfile}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {userSide !== 'spectator' && debateState.status === 'active' && (
        <div className="border-t border-slate-800 pt-4 mt-4 flex-shrink-0">
          <div className="flex gap-2 mb-2">
            <button
              onClick={() => setInputMode('text')}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${inputMode === 'text' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              Text
            </button>
            <button
              onClick={() => setInputMode('audio')}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${inputMode === 'audio' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              Voice
            </button>
          </div>

          {inputMode === 'text' ? (
            <div className="flex gap-3">
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Make your argument... (Enter to send, Shift+Enter for newline)"
                rows={3}
                className="input-field resize-none flex-1"
                disabled={sending}
                maxLength={5000}
              />
              <button
                onClick={sendTextMessage}
                disabled={!inputText.trim() || sending}
                className="btn-primary px-6 self-end"
              >
                {sending ? '...' : 'Send'}
              </button>
            </div>
          ) : (
            <AudioRecorder
              debateId={debate.id}
              onComplete={() => {}}
            />
          )}

          {inputText.length > 4500 && (
            <p className="text-xs text-amber-500 mt-1 text-right">
              {5000 - inputText.length} characters remaining
            </p>
          )}
        </div>
      )}

      {debateState.status === 'analyzing' && (
        <div className="border-t border-slate-800 pt-4 mt-4 text-center text-slate-400 flex-shrink-0">
          <div className="inline-flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-indigo-500 rounded-full border-t-transparent animate-spin" />
            AI is analyzing the debate...
          </div>
        </div>
      )}
    </div>
  )
}

function PlayerBadge({ profile, side, isUser }: {
  profile: any; side: DebaterSide; isUser: boolean
}) {
  if (!profile) return null
  const isProSide = side === 'pro'
  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${
      isProSide
        ? 'border-blue-900 bg-blue-950'
        : 'border-red-900 bg-red-950'
    } ${isUser ? 'ring-1 ring-offset-1 ring-offset-slate-950 ring-indigo-500' : ''}`}>
      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${isProSide ? 'bg-blue-600' : 'bg-red-600'}`}>
        {(profile.display_name ?? profile.username ?? '?').charAt(0).toUpperCase()}
      </div>
      <div>
        <p className="text-xs font-semibold">{profile.display_name ?? profile.username}</p>
        <p className={`text-xs ${isProSide ? 'text-blue-400' : 'text-red-400'}`}>
          {isProSide ? 'PRO' : 'CON'} {isUser ? '(You)' : ''}
        </p>
      </div>
    </div>
  )
}
