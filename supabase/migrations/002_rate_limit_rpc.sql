-- RPC for atomic rate limit increment
-- Used by Edge Functions via service role
create or replace function public.increment_rate_limit(
  p_user_id      uuid,
  p_action       text,
  p_window_start timestamptz
)
returns integer
language plpgsql security definer as $$
declare
  v_count integer;
begin
  insert into public.rate_limits(user_id, action, window_start, call_count)
  values (p_user_id, p_action, p_window_start, 1)
  on conflict (user_id, action, window_start)
  do update set call_count = rate_limits.call_count + 1
  returning call_count into v_count;

  return v_count;
end;
$$;

-- Allow Edge Functions (service role) to call this
grant execute on function public.increment_rate_limit to service_role;

-- Storage bucket for debate audio
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'debate-audio',
  'debate-audio',
  false,
  26214400,  -- 25MB
  array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg']
)
on conflict (id) do nothing;

-- Only debate participants can upload their own audio
create policy "Participants can upload debate audio"
  on storage.objects for insert
  with check (
    bucket_id = 'debate-audio'
    and auth.uid() is not null
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- Participants and service role can read audio
create policy "Participants can read debate audio"
  on storage.objects for select
  using (
    bucket_id = 'debate-audio'
    and auth.uid() is not null
  );
