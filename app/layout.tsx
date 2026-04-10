import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { QueryProvider } from '@/components/providers/QueryProvider'
import { AuthProvider } from '@/components/providers/AuthProvider'
import { Toaster } from '@/components/ui/Toaster'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: {
    default: 'Debater — Competitive Debate Platform',
    template: '%s | Debater',
  },
  description: 'Compete in ranked debates, improve your argumentation, and earn ELO rating.',
  keywords: ['debate', 'competitive', 'AI', 'argumentation', 'ELO', 'ranked'],
  openGraph: {
    type:        'website',
    locale:      'en_US',
    siteName:    'Debater',
    title:       'Debater — Competitive Debate Platform',
    description: 'Compete in ranked debates, improve your argumentation, and earn ELO rating.',
  },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  width:        'device-width',
  initialScale: 1,
  themeColor:   '#0f172a',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <AuthProvider>
          <QueryProvider>
            {children}
            <Toaster />
          </QueryProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
