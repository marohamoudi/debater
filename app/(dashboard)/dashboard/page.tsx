import { getSupabaseServerClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { getRank, getRankProgress } from '@/lib/elo'

export const metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [profileRes, recentDebatesRes, leaderboardRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user!.id)
      .single(),
    supabase
      .from('debates')
      .select(`
        id, status, mode, started_at, ended_at, current_round,
        topic:topics(title, category),
        pro_profile:profiles!pro_user_id(username, elo_rating),
        con_profile:profiles!con_user_id(username, elo_rating),
        result:debate_results(winner_side, pro_score, con_score, winner_user_id)
      `)
      .or(`pro_user_id.eq.${user!.id},con_user_id.eq.${user!.id}`)
      .eq('status', 'completed')
      .order('ended_at', { ascending: false })
      .limit(5),
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, elo_rating, elo_rank, debates_won, debates_total')
      .eq('is_public', true)
      .eq('is_banned', false)
      .order('elo_rating', { ascending: false })
      .limit(10),
  ])

  const profile     = profileRes.data!
  const debates     = recentDebatesRes.data ?? []
  const leaderboard = leaderboardRes.data ?? []
  const rank        = getRank(profile.elo_rating)
  const progress    = getRankProgress(profile.elo_rating)
  const winRate     = profile.debates_total > 0
    ? Math.round((profile.debates_won / profile.debates_total) * 100)
    : 0

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Welcome + Quick Actions */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            Welcome back, <span className="text-indigo-400">{profile.display_name ?? profile.username}</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">Ready to debate?</p>
        </div>
        <div className="flex gap-3">
          <Link href="/matchmaking" className="btn-primary">Find Match</Link>
          <Link href="/practice"    className="btn-secondary">Practice</Link>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="ELO Rating"     value={profile.elo_rating.toString()} sub={rank.name} color={rank.color} />
        <StatCard label="Win Rate"       value={`${winRate}%`}                 sub={`${profile.debates_won}W / ${profile.debates_lost}L`} />
        <StatCard label="Total Debates"  value={profile.debates_total.toString()} sub={`${profile.debates_drawn} draws`} />
        <StatCard label="Win Streak"     value={profile.win_streak.toString()}  sub={`Best: ${profile.best_win_streak}`} />
      </div>

      {/* ELO Progress bar */}
      <div className="debate-card">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">{rank.icon}</span>
            <span className="font-semibold">{rank.name}</span>
          </div>
          <span className="text-slate-400 text-sm">{profile.elo_rating} ELO</span>
        </div>
        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${progress}%`, backgroundColor: rank.color }}
          />
        </div>
        <p className="text-slate-500 text-xs mt-2">{progress}% to next rank</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Debates */}
        <div className="debate-card">
          <h2 className="font-semibold text-lg mb-4">Recent Debates</h2>
          {debates.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <p>No debates yet.</p>
              <Link href="/matchmaking" className="text-indigo-400 text-sm hover:underline mt-2 inline-block">
                Find your first match
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {debates.map((d: any) => {
                const isProUser  = d.pro_profile?.username === profile.username
                const result     = d.result?.[0]
                const userSide   = isProUser ? 'pro' : 'con'
                const won        = result?.winner_side === userSide
                const drew       = result?.winner_side === null
                const score      = isProUser ? result?.pro_score : result?.con_score
                const oppName    = isProUser ? d.con_profile?.username : d.pro_profile?.username
                return (
                  <Link
                    key={d.id}
                    href={`/debate/${d.id}/results`}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-800 hover:bg-slate-750 transition-colors"
                  >
                    <div className="min-w-0 flex-1 mr-3">
                      <p className="text-sm font-medium truncate">{d.topic?.title ?? 'Custom topic'}</p>
                      <p className="text-xs text-slate-500 mt-0.5">vs {oppName} · {d.topic?.category}</p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      {score != null && (
                        <span className="text-sm text-slate-400">{Math.round(score)}/100</span>
                      )}
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                        drew ? 'bg-slate-700 text-slate-300' :
                        won  ? 'bg-green-950 text-green-400' :
                               'bg-red-950 text-red-400'
                      }`}>
                        {drew ? 'DRAW' : won ? 'WIN' : 'LOSS'}
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* Leaderboard */}
        <div className="debate-card">
          <h2 className="font-semibold text-lg mb-4">Top Debaters</h2>
          <div className="space-y-2">
            {leaderboard.map((p: any, i: number) => (
              <Link
                key={p.id}
                href={`/profile/${p.username}`}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <span className={`w-6 text-center text-sm font-bold ${i < 3 ? 'text-amber-400' : 'text-slate-500'}`}>
                  {i + 1}
                </span>
                <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-sm font-semibold flex-shrink-0">
                  {(p.display_name ?? p.username).charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{p.display_name ?? p.username}</p>
                  <p className="text-xs text-slate-500">{p.elo_rank}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-indigo-400">{p.elo_rating}</p>
                  <p className="text-xs text-slate-500">{p.debates_won}W</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, sub, color }: {
  label: string; value: string; sub: string; color?: string
}) {
  return (
    <div className="debate-card">
      <p className="text-slate-400 text-xs uppercase tracking-wider mb-1">{label}</p>
      <p className="text-2xl font-bold" style={color ? { color } : undefined}>{value}</p>
      <p className="text-slate-500 text-xs mt-1">{sub}</p>
    </div>
  )
}
