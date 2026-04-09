-- =============================================================
-- DEBATER — Full PostgreSQL Schema
-- Supabase Migration 001: Initial Schema
-- =============================================================

-- ─────────────────────────────────────────────────────────────
-- EXTENSIONS
-- ─────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";       -- fuzzy search on topics
create extension if not exists "unaccent";       -- normalize text search

-- ─────────────────────────────────────────────────────────────
-- ENUMS
-- ─────────────────────────────────────────────────────────────
create type debate_mode    as enum ('ranked', 'custom', 'practice');
create type debate_status  as enum ('waiting', 'active', 'analyzing', 'completed', 'cancelled', 'forfeited');
create type round_phase    as enum ('opening', 'rebuttal', 'closing');
create type message_type   as enum ('text', 'audio', 'system');
create type report_reason  as enum ('harassment', 'hate_speech', 'spam', 'cheating', 'inappropriate_content', 'other');
create type report_status  as enum ('pending', 'reviewed', 'actioned', 'dismissed');
create type debater_side   as enum ('pro', 'con');

-- ─────────────────────────────────────────────────────────────
-- PROFILES
-- Extended user data beyond Supabase auth.users
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id              uuid        primary key references auth.users(id) on delete cascade,
  username        text        not null unique,
  display_name    text,
  avatar_url      text,
  bio             text,

  -- ELO
  elo_rating      integer     not null default 1200,
  peak_elo        integer     not null default 1200,
  elo_rank        text        generated always as (
    case
      when elo_rating >= 2400 then 'Grand Master'
      when elo_rating >= 2000 then 'Master'
      when elo_rating >= 1800 then 'Expert'
      when elo_rating >= 1600 then 'Advanced'
      when elo_rating >= 1400 then 'Intermediate'
      when elo_rating >= 1200 then 'Beginner'
      else 'Unranked'
    end
  ) stored,

  -- Stats
  debates_total   integer     not null default 0,
  debates_won     integer     not null default 0,
  debates_lost    integer     not null default 0,
  debates_drawn   integer     not null default 0,
  win_streak      integer     not null default 0,
  best_win_streak integer     not null default 0,

  -- Preferences
  preferred_categories  text[]  default '{}',
  is_public         boolean     not null default true,

  -- Moderation
  is_banned         boolean     not null default false,
  ban_reason        text,
  ban_expires_at    timestamptz,
  warnings_count    integer     not null default 0,

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.profiles is 'Extended user profile linked to Supabase auth.users';

create index idx_profiles_elo        on public.profiles(elo_rating desc);
create index idx_profiles_username   on public.profiles using gin(username gin_trgm_ops);

-- ─────────────────────────────────────────────────────────────
-- TOPICS
-- Curated debate topics with categories
-- ─────────────────────────────────────────────────────────────
create table public.topics (
  id            uuid        primary key default uuid_generate_v4(),
  title         text        not null,
  description   text,
  category      text        not null,   -- 'politics','tech','ethics','science','philosophy'...
  difficulty    smallint    not null default 2 check (difficulty between 1 and 5),
  is_active     boolean     not null default true,
  usage_count   integer     not null default 0,
  created_by    uuid        references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);

create index idx_topics_category    on public.topics(category);
create index idx_topics_active      on public.topics(is_active);
create index idx_topics_title_search on public.topics using gin(title gin_trgm_ops);

-- ─────────────────────────────────────────────────────────────
-- DEBATES
-- Core debate session record
-- ─────────────────────────────────────────────────────────────
create table public.debates (
  id                  uuid          primary key default uuid_generate_v4(),
  topic_id            uuid          references public.topics(id) on delete set null,
  custom_topic        text,                        -- for custom debates without a topic record
  mode                debate_mode   not null default 'ranked',
  status              debate_status not null default 'waiting',

  -- Participants
  pro_user_id         uuid          references public.profiles(id) on delete set null,
  con_user_id         uuid          references public.profiles(id) on delete set null,
  ai_opponent         boolean       not null default false,  -- practice mode

  -- ELO snapshots at debate start
  pro_elo_before      integer,
  con_elo_before      integer,

  -- Timing
  round_duration_sec  integer       not null default 180,  -- per-round time limit
  max_rounds          integer       not null default 3,
  current_round       integer       not null default 0,
  current_phase       round_phase,

  -- Invite (custom mode)
  invite_code         text          unique,
  invite_expires_at   timestamptz,

  -- Timestamps
  started_at          timestamptz,
  ended_at            timestamptz,
  created_at          timestamptz   not null default now(),
  updated_at          timestamptz   not null default now()
);

create index idx_debates_status         on public.debates(status);
create index idx_debates_pro_user       on public.debates(pro_user_id);
create index idx_debates_con_user       on public.debates(con_user_id);
create index idx_debates_mode_status    on public.debates(mode, status);
create index idx_debates_created_at     on public.debates(created_at desc);

-- ─────────────────────────────────────────────────────────────
-- DEBATE ROUNDS
-- Each round within a debate
-- ─────────────────────────────────────────────────────────────
create table public.debate_rounds (
  id              uuid          primary key default uuid_generate_v4(),
  debate_id       uuid          not null references public.debates(id) on delete cascade,
  round_number    smallint      not null,
  phase           round_phase   not null,
  active_speaker  debater_side, -- whose turn to speak/type
  started_at      timestamptz   not null default now(),
  ended_at        timestamptz,

  unique(debate_id, round_number, phase)
);

create index idx_debate_rounds_debate   on public.debate_rounds(debate_id);

-- ─────────────────────────────────────────────────────────────
-- DEBATE MESSAGES
-- Individual messages / speech segments within a debate
-- ─────────────────────────────────────────────────────────────
create table public.debate_messages (
  id              uuid          primary key default uuid_generate_v4(),
  debate_id       uuid          not null references public.debates(id) on delete cascade,
  round_id        uuid          references public.debate_rounds(id) on delete cascade,
  user_id         uuid          references public.profiles(id) on delete set null,
  side            debater_side  not null,
  message_type    message_type  not null default 'text',

  -- Content
  content         text,                     -- text message or transcript
  audio_url       text,                     -- signed URL to audio in Supabase Storage
  audio_duration  integer,                  -- seconds
  transcript      text,                     -- Whisper transcription (if audio)
  transcript_confidence float,              -- 0–1 confidence score

  -- Ordering
  sequence_number integer       not null,
  word_count      integer       generated always as (
    array_length(string_to_array(trim(coalesce(transcript, content)), ' '), 1)
  ) stored,

  is_deleted      boolean       not null default false,
  created_at      timestamptz   not null default now()
);

create index idx_debate_messages_debate     on public.debate_messages(debate_id, sequence_number);
create index idx_debate_messages_user       on public.debate_messages(user_id);
create index idx_debate_messages_round      on public.debate_messages(round_id);

-- ─────────────────────────────────────────────────────────────
-- DEBATE RESULTS
-- AI-generated analysis after debate ends
-- ─────────────────────────────────────────────────────────────
create table public.debate_results (
  id                      uuid    primary key default uuid_generate_v4(),
  debate_id               uuid    not null unique references public.debates(id) on delete cascade,

  -- Winner
  winner_side             debater_side,    -- null = draw
  winner_user_id          uuid    references public.profiles(id) on delete set null,
  winner_reasoning        text    not null,

  -- Scores (0–100)
  pro_score               numeric(5,2)  check (pro_score between 0 and 100),
  con_score               numeric(5,2)  check (con_score between 0 and 100),

  -- Per-category scores (JSON breakdown)
  pro_score_breakdown     jsonb,   -- {logic, evidence, clarity, rhetoric, rebuttal}
  con_score_breakdown     jsonb,

  -- Summaries
  pro_summary             text    not null,
  con_summary             text    not null,
  debate_summary          text    not null,

  -- Fallacies (array of objects per side)
  pro_fallacies           jsonb   not null default '[]',
  con_fallacies           jsonb   not null default '[]',

  -- Fact checks
  fact_checks             jsonb   not null default '[]',

  -- ELO changes
  pro_elo_change          integer,
  con_elo_change          integer,
  pro_elo_after           integer,
  con_elo_after           integer,

  -- Meta
  ai_model_version        text,
  analysis_tokens_used    integer,
  is_contested            boolean not null default false,  -- user disputed result
  created_at              timestamptz not null default now()
);

create index idx_debate_results_winner    on public.debate_results(winner_user_id);
create index idx_debate_results_debate    on public.debate_results(debate_id);

-- ─────────────────────────────────────────────────────────────
-- ELO HISTORY
-- Full audit trail of every ELO change
-- ─────────────────────────────────────────────────────────────
create table public.elo_history (
  id              uuid        primary key default uuid_generate_v4(),
  user_id         uuid        not null references public.profiles(id) on delete cascade,
  debate_id       uuid        references public.debates(id) on delete set null,
  elo_before      integer     not null,
  elo_after       integer     not null,
  elo_delta       integer     generated always as (elo_after - elo_before) stored,
  k_factor        integer     not null,
  opponent_elo    integer,
  result          text        not null check (result in ('win','loss','draw','forfeit')),
  created_at      timestamptz not null default now()
);

create index idx_elo_history_user        on public.elo_history(user_id, created_at desc);
create index idx_elo_history_debate      on public.elo_history(debate_id);

-- ─────────────────────────────────────────────────────────────
-- MATCHMAKING QUEUE
-- Players waiting for a ranked opponent
-- ─────────────────────────────────────────────────────────────
create table public.matchmaking_queue (
  id              uuid        primary key default uuid_generate_v4(),
  user_id         uuid        not null unique references public.profiles(id) on delete cascade,
  elo_rating      integer     not null,
  elo_range       integer     not null default 100,  -- expands every 30s
  preferred_categories  text[] default '{}',
  joined_at       timestamptz not null default now(),
  expires_at      timestamptz not null default (now() + interval '5 minutes')
);

create index idx_mm_queue_elo       on public.matchmaking_queue(elo_rating);
create index idx_mm_queue_expires   on public.matchmaking_queue(expires_at);

-- ─────────────────────────────────────────────────────────────
-- REPORTS / MODERATION FLAGS
-- ─────────────────────────────────────────────────────────────
create table public.reports (
  id              uuid          primary key default uuid_generate_v4(),
  reporter_id     uuid          not null references public.profiles(id) on delete cascade,
  reported_user_id uuid         references public.profiles(id) on delete cascade,
  debate_id       uuid          references public.debates(id) on delete set null,
  message_id      uuid          references public.debate_messages(id) on delete set null,
  reason          report_reason not null,
  details         text,
  status          report_status not null default 'pending',
  reviewed_by     uuid          references auth.users(id) on delete set null,
  reviewed_at     timestamptz,
  moderator_note  text,
  created_at      timestamptz   not null default now()
);

create index idx_reports_status          on public.reports(status);
create index idx_reports_reported_user   on public.reports(reported_user_id);

-- ─────────────────────────────────────────────────────────────
-- RECENT OPPONENTS
-- Prevent ELO farming via repeat opponents
-- ─────────────────────────────────────────────────────────────
create table public.recent_opponents (
  user_id         uuid        not null references public.profiles(id) on delete cascade,
  opponent_id     uuid        not null references public.profiles(id) on delete cascade,
  last_debated_at timestamptz not null default now(),
  debate_count    integer     not null default 1,
  primary key (user_id, opponent_id)
);

create index idx_recent_opponents_user on public.recent_opponents(user_id, last_debated_at desc);

-- ─────────────────────────────────────────────────────────────
-- RATE LIMITING TABLE
-- Track API call counts per user per window
-- ─────────────────────────────────────────────────────────────
create table public.rate_limits (
  user_id         uuid        not null references public.profiles(id) on delete cascade,
  action          text        not null,  -- 'message_send', 'debate_start', 'audio_upload'
  window_start    timestamptz not null,
  call_count      integer     not null default 1,
  primary key (user_id, action, window_start)
);

create index idx_rate_limits_user_action on public.rate_limits(user_id, action, window_start);

-- ─────────────────────────────────────────────────────────────
-- TRIGGERS
-- ─────────────────────────────────────────────────────────────

-- Auto-update updated_at timestamps
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create trigger trg_debates_updated_at
  before update on public.debates
  for each row execute function public.handle_updated_at();

-- Auto-create profile on user signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, username, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Update topic usage count when a debate is created with that topic
create or replace function public.increment_topic_usage()
returns trigger language plpgsql as $$
begin
  if new.topic_id is not null then
    update public.topics set usage_count = usage_count + 1 where id = new.topic_id;
  end if;
  return new;
end;
$$;

create trigger trg_debate_topic_usage
  after insert on public.debates
  for each row execute function public.increment_topic_usage();

-- Update profile stats after debate result is inserted
create or replace function public.update_profile_stats()
returns trigger language plpgsql security definer as $$
declare
  v_loser_id uuid;
begin
  -- Update winner stats
  if new.winner_user_id is not null then
    update public.profiles
    set
      debates_total  = debates_total + 1,
      debates_won    = debates_won + 1,
      win_streak     = win_streak + 1,
      best_win_streak = greatest(best_win_streak, win_streak + 1),
      elo_rating     = case when id = new.winner_user_id
                         then coalesce(new.pro_elo_after, new.con_elo_after, elo_rating)
                         else elo_rating end,
      peak_elo       = greatest(peak_elo,
                         case when id = new.winner_user_id
                           then coalesce(new.pro_elo_after, new.con_elo_after, elo_rating)
                           else elo_rating end)
    where id = new.winner_user_id;

    -- Determine loser
    select case when d.pro_user_id = new.winner_user_id then d.con_user_id else d.pro_user_id end
    into v_loser_id
    from public.debates d where d.id = new.debate_id;

    if v_loser_id is not null then
      update public.profiles
      set
        debates_total = debates_total + 1,
        debates_lost  = debates_lost + 1,
        win_streak    = 0,
        elo_rating    = coalesce(
          case when id = (select pro_user_id from debates where id = new.debate_id)
            then new.pro_elo_after else new.con_elo_after end,
          elo_rating
        )
      where id = v_loser_id;
    end if;
  else
    -- Draw — update both
    update public.profiles
    set debates_total = debates_total + 1,
        debates_drawn = debates_drawn + 1,
        win_streak    = 0
    where id in (
      select pro_user_id from public.debates where id = new.debate_id
      union
      select con_user_id from public.debates where id = new.debate_id
    );
  end if;

  return new;
end;
$$;

create trigger trg_debate_result_stats
  after insert on public.debate_results
  for each row execute function public.update_profile_stats();

-- ─────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ─────────────────────────────────────────────────────────────
alter table public.profiles          enable row level security;
alter table public.debates           enable row level security;
alter table public.debate_rounds     enable row level security;
alter table public.debate_messages   enable row level security;
alter table public.debate_results    enable row level security;
alter table public.elo_history       enable row level security;
alter table public.matchmaking_queue enable row level security;
alter table public.reports           enable row level security;
alter table public.recent_opponents  enable row level security;
alter table public.topics            enable row level security;
alter table public.rate_limits       enable row level security;

-- PROFILES
create policy "Public profiles are viewable by anyone"
  on public.profiles for select using (is_public = true or auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- TOPICS (public read, authenticated insert)
create policy "Topics are publicly readable"
  on public.topics for select using (is_active = true);

create policy "Authenticated users can suggest topics"
  on public.topics for insert with check (auth.uid() is not null);

-- DEBATES (participants can read their own debates)
create policy "Debate participants can view debate"
  on public.debates for select using (
    auth.uid() = pro_user_id or auth.uid() = con_user_id or status = 'completed'
  );

create policy "Authenticated users can create debates"
  on public.debates for insert with check (auth.uid() is not null);

create policy "Participants can update debate"
  on public.debates for update using (
    auth.uid() = pro_user_id or auth.uid() = con_user_id
  );

-- DEBATE ROUNDS
create policy "Debate round participants can view"
  on public.debate_rounds for select using (
    exists (
      select 1 from public.debates d
      where d.id = debate_id
        and (d.pro_user_id = auth.uid() or d.con_user_id = auth.uid() or d.status = 'completed')
    )
  );

-- DEBATE MESSAGES
create policy "Participants can view messages"
  on public.debate_messages for select using (
    exists (
      select 1 from public.debates d
      where d.id = debate_id
        and (d.pro_user_id = auth.uid() or d.con_user_id = auth.uid() or d.status = 'completed')
    )
  );

create policy "Users can insert own messages"
  on public.debate_messages for insert with check (auth.uid() = user_id);

-- DEBATE RESULTS (public once debate is complete)
create policy "Completed debate results are public"
  on public.debate_results for select using (
    exists (
      select 1 from public.debates d
      where d.id = debate_id and d.status = 'completed'
    )
  );

-- ELO HISTORY (users can see own history, leaderboard needs service role)
create policy "Users can view own elo history"
  on public.elo_history for select using (auth.uid() = user_id);

-- MATCHMAKING QUEUE (users manage their own queue entry)
create policy "Users manage own queue entry"
  on public.matchmaking_queue for all using (auth.uid() = user_id);

-- REPORTS (reporters see own reports)
create policy "Users can create reports"
  on public.reports for insert with check (auth.uid() = reporter_id);

create policy "Reporters can view own reports"
  on public.reports for select using (auth.uid() = reporter_id);

-- RECENT OPPONENTS
create policy "Users view own opponent history"
  on public.recent_opponents for select using (auth.uid() = user_id);

-- RATE LIMITS (service role only — no direct user access)
create policy "Service role manages rate limits"
  on public.rate_limits for all using (false);

-- ─────────────────────────────────────────────────────────────
-- REALTIME SUBSCRIPTIONS
-- Only enable for tables that need it
-- ─────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.debates;
alter publication supabase_realtime add table public.debate_rounds;
alter publication supabase_realtime add table public.debate_messages;
alter publication supabase_realtime add table public.debate_results;
alter publication supabase_realtime add table public.matchmaking_queue;

-- ─────────────────────────────────────────────────────────────
-- SEED: DEFAULT TOPICS
-- ─────────────────────────────────────────────────────────────
insert into public.topics (title, description, category, difficulty) values
  ('AI will cause more harm than good to society', 'Debate the net impact of artificial intelligence on humanity.', 'technology', 3),
  ('Universal Basic Income should be implemented globally', 'Should governments guarantee a basic income for all citizens?', 'economics', 3),
  ('Social media does more harm than good', 'Has social media been a net negative for society?', 'society', 2),
  ('Nuclear energy is essential for a green future', 'Is nuclear power necessary to combat climate change?', 'environment', 3),
  ('Free speech should have no legal limits', 'Should governments be prohibited from restricting any speech?', 'politics', 4),
  ('Capitalism is the best economic system', 'Is capitalism superior to alternative economic systems?', 'economics', 4),
  ('Space exploration funding should be increased', 'Should governments invest more in space exploration?', 'science', 2),
  ('The death penalty should be abolished worldwide', 'Is capital punishment ever justified?', 'ethics', 3),
  ('Standardized testing is harmful to education', 'Do standardized tests help or hurt educational outcomes?', 'education', 2),
  ('Veganism is the most ethical diet', 'Is a plant-based diet morally superior to diets including animal products?', 'ethics', 2);
