import { notFound } from 'next/navigation'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import { getRank, getRankProgress } from '@/lib/elo'
import Link from 'next/link'

interface Props {
  params: Promise<{ username: string }>
}

export async function generateMetadata({ params }: Props) {
  const { username } = await params
  return { title: `${username}'s Profile` }
}

export default async function ProfilePage({ params }: Props) {
  const { username } = await params
  const supabase = await getSupabaseServerClient()

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username)
    .eq('is_public', true)
    .eq('is_banned', false)
    .single()

  if (error || !profile) notFound()

  const rank    = getRank(profile.elo_rating)
  const progress = getRankProgress(profile.elo_rating)
  const winRate  = profile.debates_total > 0
    ? Math.round((profile.debates_won / profile.debates_total) * 100)
    : 0

  const { data: eloHistory } = await supabase
    .from('elo_history')
    .select('elo_before, elo_after, elo_delta, result, created_at')
    .eq('user_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(20)

  const { data: recentDebates } = await supabase
    .from('debates')
    .select(`
      id, mode, ended_at,
      topic:topics(title, category),
      pro_profile:profiles!pro_user_id(username),
      con_profile:profiles!con_user_id(username),
      result:debate_results(winner_side, pro_score, con_score)
    `)
    .or(`pro_user_id.eq.${profile.id},con_user_id.eq.${profile.id}`)
    .eq('status', 'completed')
    .order('ended_at', { ascending: false })
    .limit(10)

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Profile header */}
      <div className="debate-card">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-3xl font-bold flex-shrink-0">
            {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold">{profile.display_name ?? profile.username}</h1>
              <span className="elo-badge text-sm" style={{ backgroundColor: `${rank.color}20`, color: rank.color, border: `1px solid ${rank.color}40` }}>
                {rank.icon} {rank.name}
              </span>
            </div>
            <p className="text-slate-500">@{profile.username}</p>
            {profile.bio && <p className="text-slate-300 mt-2 text-sm">{profile.bio}</p>}
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-3xl font-bold text-indigo-400">{profile.elo_rating}</p>
            <p className="text-slate-500 text-sm">ELO Rating</p>
            <p className="text-slate-500 text-xs mt-1">Peak: {profile.peak_elo}</p>
          </div>
        </div>

        {/* ELO progress */}
        <div className="mt-6">
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>{rank.name}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: rank.color }} />
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Debates', value: profile.debates_total },
          { label: 'Wins',          value: profile.debates_won, color: '#22c55e' },
          { label: 'Losses',        value: profile.debates_lost, color: '#ef4444' },
          { label: 'Win Rate',      value: `${winRate}%`, color: winRate >= 50 ? '#22c55e' : '#ef4444' },
        ].map(s => (
          <div key={s.label} className="debate-card text-center">
            <p className="text-2xl font-bold" style={s.color ? { color: s.color } : undefined}>{s.value}</p>
            <p className="text-slate-400 text-xs mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* ELO History chart */}
        <div className="debate-card">
          <h2 className="font-semibold mb-4">ELO History</h2>
          {(!eloHistory || eloHistory.length === 0) ? (
            <p className="text-slate-500 text-sm text-center py-6">No rated games yet</p>
          ) : (
            <div className="space-y-2">
              {eloHistory.map((h: any, i: number) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className={`font-medium px-2 py-0.5 rounded text-xs ${
                    h.result === 'win'  ? 'bg-green-950 text-green-400' :
                    h.result === 'loss' ? 'bg-red-950 text-red-400' :
                    h.result === 'draw' ? 'bg-slate-700 text-slate-300' :
                                         'bg-orange-950 text-orange-400'
                  }`}>
                    {h.result.toUpperCase()}
                  </span>
                  <span className="text-slate-400">{h.elo_after} ELO</span>
                  <span className={`font-semibold ${h.elo_delta > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {h.elo_delta > 0 ? '+' : ''}{h.elo_delta}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent debates */}
        <div className="debate-card">
          <h2 className="font-semibold mb-4">Recent Debates</h2>
          {(!recentDebates || recentDebates.length === 0) ? (
            <p className="text-slate-500 text-sm text-center py-6">No completed debates</p>
          ) : (
            <div className="space-y-2">
              {recentDebates.map((d: any) => {
                const isProUser = d.pro_profile?.username === username
                const userSide  = isProUser ? 'pro' : 'con'
                const result    = d.result?.[0]
                const won  = result?.winner_side === userSide
                const drew = result?.winner_side === null
                return (
                  <Link
                    key={d.id}
                    href={`/debate/${d.id}/results`}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-800 hover:bg-slate-750 transition-colors text-sm"
                  >
                    <p className="truncate flex-1 mr-2 text-slate-300">{d.topic?.title ?? 'Custom'}</p>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded flex-shrink-0 ${
                      drew ? 'bg-slate-700 text-slate-300' :
                      won  ? 'bg-green-950 text-green-400' :
                             'bg-red-950 text-red-400'
                    }`}>
                      {drew ? 'DRAW' : won ? 'WIN' : 'LOSS'}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
