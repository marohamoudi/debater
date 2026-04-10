'use client'

/**
 * DebateResults — rich post-debate analysis view.
 * Shows: winner, scores, fallacies, fact checks, ELO changes.
 */

import { useState } from 'react'
import Link from 'next/link'
import type { DebateResultRecord, Fallacy, FactCheck } from '@/types/database'

interface Props {
  debate:        any
  currentUserId?: string
}

export default function DebateResults({ debate, currentUserId }: Props) {
  const [activeTab, setActiveTab] = useState<'overview' | 'fallacies' | 'facts' | 'scores'>('overview')

  const result: DebateResultRecord | null = debate.result?.[0] ?? null

  if (!result) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <div className="text-5xl mb-4 animate-spin">⚙️</div>
        <h2 className="text-xl font-semibold mb-2">Analysis in Progress</h2>
        <p className="text-slate-400">Our AI judge is reviewing the debate. This usually takes 30–60 seconds.</p>
      </div>
    )
  }

  const proProfile = debate.pro_profile
  const conProfile = debate.con_profile
  const topic      = debate.topic

  const winner     = result.winner_side
  const isDraw     = !winner
  const winnerProfile = winner === 'pro' ? proProfile : conProfile
  const isUserWinner  = result.winner_user_id === currentUserId
  const isParticipant = debate.pro_user_id === currentUserId || debate.con_user_id === currentUserId
  const userSide      = debate.pro_user_id === currentUserId ? 'pro' : 'con'
  const userEloChange = userSide === 'pro' ? result.pro_elo_change : result.con_elo_change

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Winner banner */}
      <div className={`rounded-2xl p-8 text-center border ${
        isDraw      ? 'bg-slate-900 border-slate-700' :
        isUserWinner ? 'bg-green-950 border-green-800' :
        isParticipant ? 'bg-red-950 border-red-800' :
                        'bg-indigo-950 border-indigo-800'
      }`}>
        {isDraw ? (
          <>
            <div className="text-5xl mb-3">🤝</div>
            <h1 className="text-3xl font-bold">Draw!</h1>
            <p className="text-slate-400 mt-2">Both debaters performed equally well</p>
          </>
        ) : (
          <>
            <div className="text-5xl mb-3">🏆</div>
            <h1 className="text-3xl font-bold">
              {isParticipant
                ? (isUserWinner ? 'You Won!' : 'You Lost')
                : `${winnerProfile?.display_name ?? winnerProfile?.username} Wins!`
              }
            </h1>
            <p className="text-slate-300 mt-2 max-w-xl mx-auto">{result.winner_reasoning}</p>
          </>
        )}

        {isParticipant && userEloChange !== null && (
          <div className={`inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-lg font-semibold text-lg ${
            (userEloChange ?? 0) >= 0 ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'
          }`}>
            {(userEloChange ?? 0) >= 0 ? '▲' : '▼'}
            {Math.abs(userEloChange ?? 0)} ELO
          </div>
        )}
      </div>

      {/* Topic */}
      <div className="debate-card">
        <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{topic?.category ?? 'Debate'}</p>
        <h2 className="text-lg font-semibold">{topic?.title ?? debate.custom_topic}</h2>
      </div>

      {/* Score comparison */}
      <div className="grid md:grid-cols-2 gap-4">
        <ScoreCard
          profile={proProfile}
          side="pro"
          score={result.pro_score}
          breakdown={result.pro_score_breakdown}
          eloChange={result.pro_elo_change}
          eloAfter={result.pro_elo_after}
          isWinner={winner === 'pro'}
        />
        <ScoreCard
          profile={conProfile}
          side="con"
          score={result.con_score}
          breakdown={result.con_score_breakdown}
          eloChange={result.con_elo_change}
          eloAfter={result.con_elo_after}
          isWinner={winner === 'con'}
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-800">
        {(['overview', 'fallacies', 'facts', 'scores'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            {tab}
            {tab === 'fallacies' && (result.pro_fallacies.length + result.con_fallacies.length > 0) && (
              <span className="ml-1.5 bg-orange-900 text-orange-400 text-xs px-1.5 rounded-full">
                {result.pro_fallacies.length + result.con_fallacies.length}
              </span>
            )}
            {tab === 'facts' && result.fact_checks.length > 0 && (
              <span className="ml-1.5 bg-blue-900 text-blue-400 text-xs px-1.5 rounded-full">
                {result.fact_checks.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'overview' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="debate-card">
            <h3 className="font-semibold text-blue-400 mb-3">PRO Summary</h3>
            <p className="text-slate-300 text-sm leading-relaxed">{result.pro_summary}</p>
          </div>
          <div className="debate-card">
            <h3 className="font-semibold text-red-400 mb-3">CON Summary</h3>
            <p className="text-slate-300 text-sm leading-relaxed">{result.con_summary}</p>
          </div>
          <div className="debate-card md:col-span-2">
            <h3 className="font-semibold text-slate-300 mb-3">Debate Summary</h3>
            <p className="text-slate-400 text-sm leading-relaxed">{result.debate_summary}</p>
          </div>
        </div>
      )}

      {activeTab === 'fallacies' && (
        <div className="space-y-4">
          {result.pro_fallacies.length === 0 && result.con_fallacies.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No logical fallacies detected</p>
          ) : (
            ['pro', 'con'].map(side => {
              const fallacies: Fallacy[] = side === 'pro' ? result.pro_fallacies : result.con_fallacies
              if (fallacies.length === 0) return null
              const profile = side === 'pro' ? proProfile : conProfile
              return (
                <div key={side} className="debate-card">
                  <h3 className={`font-semibold mb-4 ${side === 'pro' ? 'text-blue-400' : 'text-red-400'}`}>
                    {profile?.username ?? side.toUpperCase()} — Fallacies Detected
                  </h3>
                  <div className="space-y-3">
                    {fallacies.map((f, i) => (
                      <div key={i} className="border border-slate-800 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="fallacy-pill">{f.name}</span>
                            <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                              f.severity === 'high'   ? 'bg-red-950 text-red-400' :
                              f.severity === 'medium' ? 'bg-amber-950 text-amber-400' :
                                                        'bg-slate-800 text-slate-400'
                            }`}>
                              {f.severity} severity
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-slate-300 mb-2">{f.description}</p>
                        <blockquote className="border-l-2 border-slate-700 pl-3 text-slate-500 text-sm italic">
                          &ldquo;{f.quote}&rdquo;
                        </blockquote>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {activeTab === 'facts' && (
        <div className="space-y-3">
          {result.fact_checks.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No specific factual claims detected</p>
          ) : (
            result.fact_checks.map((fc: FactCheck, i: number) => (
              <div key={i} className="debate-card">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-medium mb-1">&ldquo;{fc.claim}&rdquo;</p>
                    <p className="text-xs text-slate-500 mb-2">
                      Claimed by {fc.speaker.toUpperCase()} debater
                    </p>
                    <p className="text-sm text-slate-400">{fc.explanation}</p>
                    {fc.source && (
                      <p className="text-xs text-indigo-400 mt-1">Source: {fc.source}</p>
                    )}
                  </div>
                  <span className={`flex-shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full ${
                    fc.verdict === 'accurate'      ? 'bg-green-950 text-green-400' :
                    fc.verdict === 'inaccurate'    ? 'bg-red-950 text-red-400' :
                    fc.verdict === 'misleading'    ? 'bg-amber-950 text-amber-400' :
                                                     'bg-slate-800 text-slate-400'
                  }`}>
                    {fc.verdict}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'scores' && (
        <div className="grid md:grid-cols-2 gap-4">
          {['pro', 'con'].map(side => {
            const breakdown = side === 'pro' ? result.pro_score_breakdown : result.con_score_breakdown
            const profile   = side === 'pro' ? proProfile : conProfile
            const total     = side === 'pro' ? result.pro_score : result.con_score
            if (!breakdown) return null
            return (
              <div key={side} className="debate-card">
                <h3 className={`font-semibold mb-4 ${side === 'pro' ? 'text-blue-400' : 'text-red-400'}`}>
                  {profile?.username ?? side.toUpperCase()} — Score: {Math.round(total ?? 0)}/100
                </h3>
                <div className="space-y-3">
                  {Object.entries(breakdown).map(([dim, score]) => (
                    <div key={dim}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-300 capitalize">{dim}</span>
                        <span className="font-semibold">{score}/20</span>
                      </div>
                      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full score-bar ${side === 'pro' ? 'bg-blue-500' : 'bg-red-500'}`}
                          style={{ width: `${(score / 20) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Link href="/matchmaking" className="btn-primary">Find Another Match</Link>
        <Link href="/dashboard"   className="btn-secondary">Dashboard</Link>
      </div>
    </div>
  )
}

function ScoreCard({ profile, side, score, breakdown, eloChange, eloAfter, isWinner }: any) {
  const isProSide = side === 'pro'
  return (
    <div className={`debate-card relative ${isWinner ? `ring-2 ${isProSide ? 'ring-blue-500' : 'ring-red-500'}` : ''}`}>
      {isWinner && (
        <div className={`absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-bold px-3 py-0.5 rounded-full ${
          isProSide ? 'bg-blue-600' : 'bg-red-600'
        }`}>
          WINNER
        </div>
      )}
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
          isProSide ? 'bg-blue-600' : 'bg-red-600'
        }`}>
          {(profile?.display_name ?? profile?.username ?? '?').charAt(0).toUpperCase()}
        </div>
        <div>
          <p className="font-semibold">{profile?.display_name ?? profile?.username}</p>
          <p className={`text-xs ${isProSide ? 'text-blue-400' : 'text-red-400'}`}>
            {isProSide ? 'PRO' : 'CON'}
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-3xl font-bold">{Math.round(score ?? 0)}</p>
          <p className="text-xs text-slate-500">/100</p>
        </div>
      </div>

      {eloChange !== null && (
        <div className={`flex items-center justify-between text-sm border-t border-slate-800 pt-3 mt-3 ${
          (eloChange ?? 0) >= 0 ? 'text-green-400' : 'text-red-400'
        }`}>
          <span>ELO Change</span>
          <span className="font-semibold">
            {(eloChange ?? 0) >= 0 ? '+' : ''}{eloChange} → {eloAfter}
          </span>
        </div>
      )}
    </div>
  )
}
