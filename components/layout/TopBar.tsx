'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import type { Profile } from '@/types/database'

export default function TopBar({ profile }: { profile: Partial<Profile> }) {
  const router   = useRouter()
  const supabase = getSupabaseBrowserClient()

  async function signOut() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <header className="border-b border-slate-800 px-6 py-3 flex items-center justify-between bg-slate-950 flex-shrink-0">
      {/* Mobile logo */}
      <span className="text-lg font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent lg:hidden">
        Debater
      </span>

      <div className="flex-1 lg:flex-none" />

      <div className="flex items-center gap-3">
        <Link href="/matchmaking" className="btn-primary text-sm py-2 px-4 hidden sm:inline-flex">
          Find Match
        </Link>

        <div className="relative group">
          <button className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-sm">
            {(profile.display_name ?? profile.username ?? '?').charAt(0).toUpperCase()}
          </button>
          {/* Dropdown */}
          <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-slate-800 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
            <div className="p-3 border-b border-slate-800">
              <p className="text-sm font-medium">{profile.display_name ?? profile.username}</p>
              <p className="text-xs text-indigo-400">{profile.elo_rating} ELO</p>
            </div>
            <div className="p-2 space-y-1">
              <Link href={`/profile/${profile.username}`} className="flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors">
                Profile
              </Link>
              <Link href="/settings" className="flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors">
                Settings
              </Link>
              <button onClick={signOut} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-950 rounded-lg transition-colors">
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
