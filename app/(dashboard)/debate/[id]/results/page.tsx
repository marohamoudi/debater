import { notFound } from 'next/navigation'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import DebateResults from '@/components/debate/DebateResults'

interface Props {
  params: Promise<{ id: string }>
}

export default async function DebateResultsPage({ params }: Props) {
  const { id } = await params
  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: debate, error } = await supabase
    .from('debates')
    .select(`
      *,
      topic:topics(title, description, category),
      pro_profile:profiles!pro_user_id(id, username, display_name, avatar_url, elo_rating),
      con_profile:profiles!con_user_id(id, username, display_name, avatar_url, elo_rating),
      result:debate_results(*)
    `)
    .eq('id', id)
    .single()

  if (error || !debate) notFound()
  if (debate.status !== 'completed' && debate.status !== 'analyzing') notFound()

  return (
    <DebateResults
      debate={debate as any}
      currentUserId={user?.id}
    />
  )
}
