import { redirect, notFound } from 'next/navigation'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import DebateArena from '@/components/debate/DebateArena'

interface Props {
  params: Promise<{ id: string }>
}

export default async function DebatePage({ params }: Props) {
  const { id } = await params
  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: debate, error } = await supabase
    .from('debates')
    .select(`
      *,
      topic:topics(id, title, description, category),
      pro_profile:profiles!pro_user_id(id, username, display_name, avatar_url, elo_rating, elo_rank),
      con_profile:profiles!con_user_id(id, username, display_name, avatar_url, elo_rating, elo_rank)
    `)
    .eq('id', id)
    .single()

  if (error || !debate) notFound()

  const isParticipant = debate.pro_user_id === user.id || debate.con_user_id === user.id
  if (!isParticipant && debate.status !== 'completed') redirect('/dashboard')

  if (debate.status === 'completed') redirect(`/debate/${id}/results`)

  const side: 'pro' | 'con' | 'spectator' =
    debate.pro_user_id === user.id ? 'pro' :
    debate.con_user_id === user.id ? 'con' : 'spectator'

  // Fetch initial messages
  const { data: messages } = await supabase
    .from('debate_messages')
    .select('*')
    .eq('debate_id', id)
    .eq('is_deleted', false)
    .order('sequence_number', { ascending: true })

  return (
    <DebateArena
      debate={debate as any}
      currentUserId={user.id}
      userSide={side}
      initialMessages={messages ?? []}
    />
  )
}
