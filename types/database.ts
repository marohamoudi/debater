/**
 * Database type definitions — mirrors the Supabase schema.
 * Generated from 001_initial_schema.sql — keep in sync.
 */

export type DebateMode   = 'ranked' | 'custom' | 'practice'
export type DebateStatus = 'waiting' | 'active' | 'analyzing' | 'completed' | 'cancelled' | 'forfeited'
export type RoundPhase   = 'opening' | 'rebuttal' | 'closing'
export type MessageType  = 'text' | 'audio' | 'system'
export type DebaterSide  = 'pro' | 'con'
export type ReportReason = 'harassment' | 'hate_speech' | 'spam' | 'cheating' | 'inappropriate_content' | 'other'
export type ReportStatus = 'pending' | 'reviewed' | 'actioned' | 'dismissed'
export type DebateResult = 'win' | 'loss' | 'draw' | 'forfeit'

export interface Profile {
  id:                    string
  username:              string
  display_name:          string | null
  avatar_url:            string | null
  bio:                   string | null
  elo_rating:            number
  peak_elo:              number
  elo_rank:              string
  debates_total:         number
  debates_won:           number
  debates_lost:          number
  debates_drawn:         number
  win_streak:            number
  best_win_streak:       number
  preferred_categories:  string[]
  is_public:             boolean
  is_banned:             boolean
  ban_reason:            string | null
  ban_expires_at:        string | null
  warnings_count:        number
  created_at:            string
  updated_at:            string
}

export interface Topic {
  id:          string
  title:       string
  description: string | null
  category:    string
  difficulty:  number
  is_active:   boolean
  usage_count: number
  created_by:  string | null
  created_at:  string
}

export interface Debate {
  id:                 string
  topic_id:           string | null
  custom_topic:       string | null
  mode:               DebateMode
  status:             DebateStatus
  pro_user_id:        string | null
  con_user_id:        string | null
  ai_opponent:        boolean
  pro_elo_before:     number | null
  con_elo_before:     number | null
  round_duration_sec: number
  max_rounds:         number
  current_round:      number
  current_phase:      RoundPhase | null
  invite_code:        string | null
  invite_expires_at:  string | null
  started_at:         string | null
  ended_at:           string | null
  created_at:         string
  updated_at:         string
}

export interface DebateRound {
  id:             string
  debate_id:      string
  round_number:   number
  phase:          RoundPhase
  active_speaker: DebaterSide | null
  started_at:     string
  ended_at:       string | null
}

export interface DebateMessage {
  id:                    string
  debate_id:             string
  round_id:              string | null
  user_id:               string | null
  side:                  DebaterSide
  message_type:          MessageType
  content:               string | null
  audio_url:             string | null
  audio_duration:        number | null
  transcript:            string | null
  transcript_confidence: number | null
  sequence_number:       number
  word_count:            number | null
  is_deleted:            boolean
  created_at:            string
}

export interface ScoreBreakdown {
  logic:    number
  evidence: number
  clarity:  number
  rhetoric: number
  rebuttal: number
}

export interface Fallacy {
  name:        string
  description: string
  quote:       string
  severity:    'low' | 'medium' | 'high'
}

export interface FactCheck {
  claim:       string
  speaker:     'pro' | 'con'
  verdict:     'accurate' | 'inaccurate' | 'misleading' | 'unverifiable'
  explanation: string
  source:      string | null
}

export interface DebateResultRecord {
  id:                   string
  debate_id:            string
  winner_side:          DebaterSide | null
  winner_user_id:       string | null
  winner_reasoning:     string
  pro_score:            number | null
  con_score:            number | null
  pro_score_breakdown:  ScoreBreakdown | null
  con_score_breakdown:  ScoreBreakdown | null
  pro_summary:          string
  con_summary:          string
  debate_summary:       string
  pro_fallacies:        Fallacy[]
  con_fallacies:        Fallacy[]
  fact_checks:          FactCheck[]
  pro_elo_change:       number | null
  con_elo_change:       number | null
  pro_elo_after:        number | null
  con_elo_after:        number | null
  ai_model_version:     string | null
  analysis_tokens_used: number | null
  is_contested:         boolean
  created_at:           string
}

export interface EloHistory {
  id:           string
  user_id:      string
  debate_id:    string | null
  elo_before:   number
  elo_after:    number
  elo_delta:    number
  k_factor:     number
  opponent_elo: number | null
  result:       DebateResult
  created_at:   string
}

export interface Report {
  id:               string
  reporter_id:      string
  reported_user_id: string | null
  debate_id:        string | null
  message_id:       string | null
  reason:           ReportReason
  details:          string | null
  status:           ReportStatus
  reviewed_by:      string | null
  reviewed_at:      string | null
  moderator_note:   string | null
  created_at:       string
}

// ─────────────────────────────────────────────────────────────
// Supabase Database generic type for createClient<Database>
// ─────────────────────────────────────────────────────────────
export interface Database {
  public: {
    Tables: {
      profiles:          { Row: Profile;           Insert: Partial<Profile>;           Update: Partial<Profile> }
      topics:            { Row: Topic;             Insert: Partial<Topic>;             Update: Partial<Topic> }
      debates:           { Row: Debate;            Insert: Partial<Debate>;            Update: Partial<Debate> }
      debate_rounds:     { Row: DebateRound;       Insert: Partial<DebateRound>;       Update: Partial<DebateRound> }
      debate_messages:   { Row: DebateMessage;     Insert: Partial<DebateMessage>;     Update: Partial<DebateMessage> }
      debate_results:    { Row: DebateResultRecord;Insert: Partial<DebateResultRecord>;Update: Partial<DebateResultRecord> }
      elo_history:       { Row: EloHistory;        Insert: Partial<EloHistory>;        Update: Partial<EloHistory> }
      reports:           { Row: Report;            Insert: Partial<Report>;            Update: Partial<Report> }
      matchmaking_queue: { Row: any;               Insert: any;                        Update: any }
      recent_opponents:  { Row: any;               Insert: any;                        Update: any }
    }
    Views:   {}
    Functions: {}
    Enums: {
      debate_mode:    DebateMode
      debate_status:  DebateStatus
      round_phase:    RoundPhase
      message_type:   MessageType
      debater_side:   DebaterSide
      report_reason:  ReportReason
      report_status:  ReportStatus
    }
  }
}
