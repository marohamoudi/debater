/**
 * React Query hook for fetching debate messages.
 * Also exposes a mutation to submit a text message.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import type { DebateMessage } from '@/types/database'

export function useDebateMessages(debateId: string) {
  const supabase = getSupabaseBrowserClient()

  return useQuery({
    queryKey: ['debate-messages', debateId],
    queryFn:  async () => {
      const { data, error } = await supabase
        .from('debate_messages')
        .select('*')
        .eq('debate_id', debateId)
        .eq('is_deleted', false)
        .order('sequence_number', { ascending: true })

      if (error) throw error
      return data as DebateMessage[]
    },
    staleTime: 0,
    refetchOnWindowFocus: false,
  })
}

export function useSendMessage(debateId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (content: string) => {
      const supabase = getSupabaseBrowserClient()
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token ?? ''

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/submit-message`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization:  `Bearer ${token}`,
          },
          body: JSON.stringify({ debate_id: debateId, content, message_type: 'text' }),
        }
      )

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error ?? 'Failed to send message')
      }

      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate-messages', debateId] })
    },
  })
}
