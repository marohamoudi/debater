import Link from 'next/link'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/dashboard')

  return (
    <main className="min-h-screen flex flex-col">
      {/* Nav */}
      <nav className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <span className="text-2xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          Debater
        </span>
        <div className="flex items-center gap-4">
          <Link href="/login" className="text-slate-400 hover:text-slate-200 transition-colors text-sm">
            Sign In
          </Link>
          <Link href="/register" className="btn-primary text-sm py-2 px-4">
            Get Started
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center px-6 text-center py-24">
        <div className="mb-6 inline-flex items-center gap-2 bg-indigo-950 border border-indigo-800 rounded-full px-4 py-1.5 text-sm text-indigo-300">
          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse" />
          AI-powered debate analysis
        </div>

        <h1 className="text-5xl md:text-7xl font-extrabold mb-6 max-w-4xl leading-tight">
          Debate. <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">Improve.</span> Dominate.
        </h1>

        <p className="text-slate-400 text-xl max-w-2xl mb-10 leading-relaxed">
          Compete in ranked debates analyzed by AI. Get scored on logic, evidence, and rhetoric.
          Climb the ELO ladder. Become a master debater.
        </p>

        <div className="flex flex-col sm:flex-row gap-4">
          <Link href="/register" className="btn-primary text-lg py-3 px-8">
            Start Debating Free
          </Link>
          <Link href="/register?mode=practice" className="btn-secondary text-lg py-3 px-8">
            Practice vs AI
          </Link>
        </div>

        {/* Social proof */}
        <p className="mt-8 text-slate-600 text-sm">
          Join thousands of debaters improving their critical thinking
        </p>
      </section>

      {/* Feature grid */}
      <section className="border-t border-slate-800 py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-4">Everything you need to win debates</h2>
          <p className="text-slate-400 text-center mb-16 max-w-2xl mx-auto">
            Debater combines real-time debate infrastructure with cutting-edge AI analysis to give you an unmatched competitive experience.
          </p>

          <div className="grid md:grid-cols-3 gap-6">
            {FEATURES.map(f => (
              <div key={f.title} className="debate-card">
                <div className="text-3xl mb-4">{f.icon}</div>
                <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-slate-800 py-20 px-6 text-center bg-slate-900">
        <h2 className="text-4xl font-bold mb-4">Ready to test your arguments?</h2>
        <p className="text-slate-400 mb-8 max-w-xl mx-auto">
          Join ranked matchmaking and let AI be the fair, unbiased judge.
        </p>
        <Link href="/register" className="btn-primary text-lg py-3 px-10">
          Create Free Account
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-6 px-6 text-center text-slate-600 text-sm">
        &copy; {new Date().getFullYear()} Debater. Built with Next.js, Supabase & Claude.
      </footer>
    </main>
  )
}

const FEATURES = [
  {
    icon: '🤖',
    title: 'AI Judge',
    description: 'Claude analyzes every debate for logical fallacies, fact accuracy, argument strength, and rhetorical effectiveness.',
  },
  {
    icon: '♟️',
    title: 'ELO Rating',
    description: 'Chess-style rating system with dynamic K-factors. Climb from Beginner to Grand Master across all debate categories.',
  },
  {
    icon: '🎙️',
    title: 'Voice & Text',
    description: 'Debate via text or voice. Audio is transcribed by Whisper and analyzed the same way as written arguments.',
  },
  {
    icon: '⚡',
    title: 'Ranked Matchmaking',
    description: 'Get matched with opponents near your ELO. The range expands if no match is found so you never wait long.',
  },
  {
    icon: '🔍',
    title: 'Fact Checking',
    description: 'AI flags inaccurate statistics and misleading claims in real-time analysis, with references where possible.',
  },
  {
    icon: '🎯',
    title: 'Practice Mode',
    description: 'Debate against our AI opponent to hone your skills before entering ranked play. No ELO at stake.',
  },
]
