'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { getRank } from '@/lib/elo'
import type { Profile } from '@/types/database'

const NAV = [
  { href: '/dashboard',   label: 'Dashboard',   icon: '🏠' },
  { href: '/matchmaking', label: 'Find Match',   icon: '⚔️' },
  { href: '/practice',    label: 'Practice',     icon: '🤖' },
  { href: '/leaderboard', label: 'Leaderboard',  icon: '🏆' },
]

export default function Sidebar({ profile }: { profile: Partial<Profile> }) {
  const pathname = usePathname()
  const rank     = getRank(profile.elo_rating ?? 1200)

  return (
    <aside className="w-64 flex-shrink-0 border-r border-slate-800 flex flex-col bg-slate-900 hidden lg:flex">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-slate-800">
        <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          Debater
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map(item => {
          const active = pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-indigo-950 text-indigo-300 border border-indigo-900'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Profile card */}
      <div className="border-t border-slate-800 p-4">
        <Link
          href={`/profile/${profile.username}`}
          className="flex items-center gap-3 hover:bg-slate-800 rounded-lg p-2 transition-colors"
        >
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-sm flex-shrink-0">
            {(profile.display_name ?? profile.username ?? '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{profile.display_name ?? profile.username}</p>
            <div className="flex items-center gap-1">
              <span className="text-xs" style={{ color: rank.color }}>{rank.icon} {rank.name}</span>
              <span className="text-xs text-slate-500">{profile.elo_rating}</span>
            </div>
          </div>
        </Link>
      </div>
    </aside>
  )
}
