/**
 * Simple sliding-window rate limiter backed by the rate_limits table.
 * Returns true if the request should be blocked.
 */
export async function checkRateLimit(
  supabase: any,
  userId: string,
  action: string,
  maxCalls: number,
  windowSeconds: number,
): Promise<boolean> {
  const windowStart = new Date(
    Math.floor(Date.now() / (windowSeconds * 1000)) * (windowSeconds * 1000)
  ).toISOString()

  const { data, error } = await supabase
    .from('rate_limits')
    .upsert(
      { user_id: userId, action, window_start: windowStart, call_count: 1 },
      {
        onConflict: 'user_id,action,window_start',
        ignoreDuplicates: false,
      }
    )
    .select('call_count')
    .single()

  if (error) {
    // If upsert fails (race), increment manually
    const { data: updated } = await supabase.rpc('increment_rate_limit', {
      p_user_id:      userId,
      p_action:       action,
      p_window_start: windowStart,
    })
    return (updated ?? 0) > maxCalls
  }

  // On first insert call_count = 1; on conflict it stays 1 (upsert doesn't increment)
  // We use an RPC for atomic increment:
  const { data: count } = await supabase.rpc('increment_rate_limit', {
    p_user_id:      userId,
    p_action:       action,
    p_window_start: windowStart,
  })

  return (count ?? 1) > maxCalls
}
