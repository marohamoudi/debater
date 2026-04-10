# Debater — System Architecture

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENTS                                  │
│   Browser (Next.js App Router + Tailwind + Zustand)             │
│   Audio Capture (Web Audio API + MediaRecorder)                 │
│   Realtime Updates (Supabase Realtime WebSocket)                │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTPS / WSS
┌──────────────────────────▼──────────────────────────────────────┐
│                     SUPABASE PLATFORM                           │
│                                                                 │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │  Supabase   │  │  PostgreSQL  │  │   Supabase Storage     │ │
│  │    Auth     │  │  + RLS + RPC │  │   (debate-audio)       │ │
│  │ (email+OAuth│  │              │  │   25MB limit / file    │ │
│  └─────────────┘  └──────────────┘  └────────────────────────┘ │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  EDGE FUNCTIONS (Deno)                   │  │
│  │  matchmaking  │ submit-message │ upload-audio            │  │
│  │  analyze-debate               │ _shared/prompts.ts       │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Supabase Realtime                           │  │
│  │  Tables: debates, debate_rounds, debate_messages,        │  │
│  │          debate_results, matchmaking_queue               │  │
│  └──────────────────────────────────────────────────────────┘  │
└──────────────────────────┬──────────────────────────────────────┘
                           │
     ┌─────────────────────┴──────────────────────┐
     │                                            │
┌────▼──────────────┐                   ┌─────────▼───────────┐
│  Anthropic Claude │                   │   OpenAI Whisper    │
│  (claude-opus-4-6)│                   │   (audio → text)    │
│  Debate analysis  │                   │   Called from Edge  │
│  Fallacy detect.  │                   │   Function          │
│  Scoring + Winner │                   └─────────────────────┘
└───────────────────┘
```

---

## Database Schema Overview

| Table               | Purpose                                      | Realtime |
|---------------------|----------------------------------------------|----------|
| `profiles`          | User data, ELO, stats, ban status            | No       |
| `topics`            | Curated debate topics with categories        | No       |
| `debates`           | Debate sessions (status machine)             | Yes      |
| `debate_rounds`     | Individual rounds within a debate            | Yes      |
| `debate_messages`   | All messages/audio segments                  | Yes      |
| `debate_results`    | AI-generated analysis + scores               | Yes      |
| `elo_history`       | Full ELO audit trail per user                | No       |
| `matchmaking_queue` | Players waiting for opponents                | Yes      |
| `recent_opponents`  | Prevents ELO farming (24h cooldown)          | No       |
| `reports`           | Moderation reports                           | No       |
| `rate_limits`       | Per-user per-action sliding window counters  | No       |

### Debate Status Machine
```
waiting → active → analyzing → completed
       ↘              ↗
        cancelled  forfeited
```

---

## ELO System

### K-Factor Tiers
| Condition          | K-Factor | Reason                      |
|--------------------|----------|-----------------------------|
| < 20 games played  | 40       | Provisional period          |
| Rating < 1400      | 32       | Beginners need fast movement|
| Rating < 1800      | 24       | Standard intermediate       |
| Rating < 2200      | 16       | Slower adjustment           |
| Rating ≥ 2200      | 10       | Masters stay stable         |

### Anti-Abuse Mechanics
- **Recent opponents**: 24h cooldown prevents farming the same player
- **ELO range expansion**: Matchmaking range starts at ±100, expands +50 every 30s (max ±600)
- **Anti-farming dampening**: Beating someone 200+ below your rating gives diminishing ELO
- **Forfeit penalty**: Scores as 0.25 (worse than a full loss)
- **Floor**: ELO cannot drop below 100

### Rank Thresholds
| Rank         | ELO Range    |
|--------------|--------------|
| Unranked     | < 1200       |
| Beginner     | 1200 – 1399  |
| Intermediate | 1400 – 1599  |
| Advanced     | 1600 – 1799  |
| Expert       | 1800 – 1999  |
| Master       | 2000 – 2399  |
| Grand Master | 2400+        |

---

## AI Analysis System

### Claude Prompt Architecture
All AI prompts are in `supabase/functions/_shared/prompts.ts`.

**Design decisions:**
1. **Chain-of-thought in `<thinking>` tags** — Claude reasons through scoring before outputting JSON, but the thinking is hidden from users
2. **Predefined fallacy taxonomy** — 17 named fallacies ensure consistent detection
3. **Fixed score rubric** — 5 dimensions × 20 pts each = 100 total. No ambiguity
4. **Anti-bias instruction** — Explicit: judge on *performance*, not the *position* being argued
5. **Structured JSON output** — ````json ... ``` ` block for deterministic parsing
6. **Fact-check verdict enum** — 4 fixed values: `accurate`, `inaccurate`, `misleading`, `unverifiable`

### Scoring Rubric (per debater, 0-100)
| Dimension  | Max | What it measures                           |
|------------|-----|--------------------------------------------|
| Logic      | 20  | Soundness of reasoning                     |
| Evidence   | 20  | Data, studies, examples cited              |
| Clarity    | 20  | Organization and coherence                 |
| Rhetoric   | 20  | Persuasiveness and communication           |
| Rebuttal   | 20  | Effectiveness addressing opponent's points |

---

## API / Edge Function Reference

### `POST /matchmaking/join`
```json
// Request
{ "preferred_categories": ["technology", "ethics"] }

// Response
{ "status": "queued", "elo": 1450 }
```

### `POST /matchmaking/poll`
```json
// Response (waiting)
{ "status": "waiting", "wait_seconds": 45, "elo_range": 200 }

// Response (matched)
{ "status": "matched", "debate_id": "uuid", "side": "pro" }
```

### `POST /submit-message`
```json
// Request
{ "debate_id": "uuid", "content": "AI cannot be conscious because...", "message_type": "text" }

// Response
{ "success": true, "message_id": "uuid", "sequence_number": 7 }
```

### `POST /upload-audio` (multipart/form-data)
```
Fields: debate_id (string), audio (File), round_id (string, optional)

// Response
{ "success": true, "message_id": "uuid", "audio_url": "...", "transcript": "...", "transcribed": true }
```

### `POST /analyze-debate`
```json
// Request
{ "debate_id": "uuid" }

// Response
{
  "success": true,
  "winner": "pro",
  "pro_score": 72.5,
  "con_score": 61.0,
  "pro_elo_change": +18,
  "con_elo_change": -18
}
```

---

## Rate Limits

| Action           | Limit           | Window |
|------------------|-----------------|--------|
| `matchmaking`    | 30 requests     | 1 min  |
| `message_send`   | 60 messages     | 1 min  |
| `audio_upload`   | 10 uploads      | 1 min  |
| `debate_start`   | 5 new debates   | 1 hour |

---

## Security Architecture

### Authentication & Authorization
- Supabase Auth handles all identity (email + Google/GitHub OAuth)
- Row Level Security enforces data access at the DB layer — no bypassing via API
- Edge Functions validate JWT on every request via `supabase.auth.getUser()`
- Service role key is never exposed to the frontend

### Content Security
- Messages are length-limited (10–5000 chars)
- Audio is MIME-type validated before upload
- Optional moderation prompt can screen messages before storage
- Anti-XSS: `<script>` tags stripped from content before storage
- SQL injection: not possible — all queries use Supabase typed client (parameterized)

### Privacy
- Audio files stored in private Supabase Storage bucket
- Signed URLs expire in 7 days (for analysis window only)
- Completed debate results are public by default (users can contest)
- Profiles can be set to private (`is_public = false`)

---

## Frontend Page Structure

```
app/
├── page.tsx                     # Landing page (public)
├── (auth)/
│   ├── login/page.tsx           # Email + OAuth login
│   └── register/page.tsx        # Registration with username
├── auth/callback/route.ts       # OAuth code exchange
└── (dashboard)/
    ├── layout.tsx               # Auth guard + Sidebar + TopBar
    ├── dashboard/page.tsx       # Stats, recent debates, leaderboard
    ├── matchmaking/page.tsx     # Queue UI with animated search
    ├── practice/page.tsx        # AI opponent (TBD)
    ├── leaderboard/page.tsx     # Global leaderboard (TBD)
    ├── settings/page.tsx        # Profile + preferences (TBD)
    ├── debate/[id]/
    │   ├── page.tsx             # Live debate arena
    │   └── results/page.tsx     # Post-debate analysis
    └── profile/[username]/
        └── page.tsx             # Public profile + ELO history
```

### Component Tree
```
DebateArena
├── PlayerBadge (×2)
├── DebateTimer
├── MessageBubble (×N)
├── AudioRecorder | TextInput

DebateResults
├── WinnerBanner
├── ScoreCard (×2)
├── Tabs:
│   ├── Overview (summaries)
│   ├── Fallacies
│   ├── Fact Checks
│   └── Score Breakdown
```

---

## Deployment Checklist

### Pre-Launch
- [ ] Create Supabase project
- [ ] Run migrations: `supabase db push`
- [ ] Deploy Edge Functions: `supabase functions deploy`
- [ ] Set Supabase secrets:
  ```bash
  supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
  supabase secrets set OPENAI_API_KEY=sk-...
  supabase secrets set ALLOWED_ORIGIN=https://yourdomain.com
  ```
- [ ] Configure OAuth providers in Supabase Dashboard (Auth → Providers)
- [ ] Create `debate-audio` storage bucket (handled in migration 002)
- [ ] Configure Realtime tables in Supabase Dashboard

### Vercel Deployment
```bash
# 1. Push code
git push origin main

# 2. Set env vars in Vercel dashboard or:
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY

# 3. Deploy
vercel --prod
```

### Post-Deploy Verification
- [ ] Auth flow works (email + OAuth)
- [ ] Realtime connection established in debate arena
- [ ] Audio recording and upload work
- [ ] AI analysis completes within 60s
- [ ] ELO updates correctly after analysis
- [ ] Profile stats reflect new results

### Scaling Considerations (100k+ users)

| Concern                  | Solution                                          |
|--------------------------|---------------------------------------------------|
| DB connection pool       | Use Supabase connection pooler (PgBouncer) in transaction mode |
| Matchmaking latency      | Keep queue table indexed on `elo_rating`; run Edge Function on cron for cleanup |
| AI analysis cost         | Cache analysis prompts; use `claude-haiku-4-5` for moderation, `claude-opus-4-6` for full analysis |
| Audio storage costs      | Auto-delete audio after 30 days with Supabase Storage lifecycle rules |
| Rate limit table growth  | Add a cron job to purge entries older than 1 hour |
| Realtime connections     | Supabase Realtime scales horizontally; upgrade plan as needed |
| Read traffic             | Add `pg_stat_statements` monitoring; add DB indexes as query patterns emerge |

### Monitoring
- Enable Supabase logs for Edge Functions
- Set up alerts on `debate_results` insert failures (analysis failures)
- Track ELO distribution to detect rating inflation/deflation
- Monitor `rate_limits` table for abuse patterns

---

## File Structure

```
debater/
├── app/                              # Next.js App Router
│   ├── (auth)/login|register/
│   ├── (dashboard)/dashboard|matchmaking|debate|profile/
│   ├── auth/callback/route.ts
│   ├── globals.css
│   └── layout.tsx
├── components/
│   ├── debate/                       # DebateArena, Timer, AudioRecorder, Results
│   ├── layout/                       # Sidebar, TopBar
│   ├── providers/                    # QueryProvider, AuthProvider
│   └── ui/                           # Toaster
├── hooks/
│   └── useDebateMessages.ts
├── lib/
│   ├── elo.ts                        # ELO algorithm
│   └── supabase/client.ts|server.ts
├── store/
│   └── debateStore.ts               # Zustand live state
├── supabase/
│   ├── functions/
│   │   ├── _shared/                  # cors, rateLimit, prompts, elo
│   │   ├── matchmaking/
│   │   ├── analyze-debate/
│   │   ├── submit-message/
│   │   └── upload-audio/
│   └── migrations/
│       ├── 001_initial_schema.sql
│       └── 002_rate_limit_rpc.sql
├── types/database.ts
├── .env.example
├── next.config.ts
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```
