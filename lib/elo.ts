/**
 * Debater ELO Engine
 *
 * Chess-style ELO with:
 * - Dynamic K-factor based on rating tier
 * - Provisional period for new players (first 20 games)
 * - Forfeit penalty (smaller than normal loss)
 * - Category-specific ratings (optional)
 * - Anti-farming: diminishing returns vs. weaker opponents
 */

export type DebateResult = 'win' | 'loss' | 'draw' | 'forfeit'

export interface EloCalculationInput {
  playerRating:     number
  opponentRating:   number
  result:           DebateResult
  playerGamesPlayed?: number   // for provisional K-factor
}

export interface EloCalculationOutput {
  newRating:     number
  delta:         number
  expectedScore: number
  kFactor:       number
}

// ─────────────────────────────────────────────────────────────
// K-FACTOR TIERS
// ─────────────────────────────────────────────────────────────
const K_FACTOR_TIERS = [
  { maxGames: 20,   k: 40 },   // provisional: large adjustments
  { maxRating: 1400, k: 32 },  // beginners
  { maxRating: 1800, k: 24 },  // intermediate
  { maxRating: 2200, k: 16 },  // advanced
  { maxRating: Infinity, k: 10 }, // master+: stable
] as const

export function getKFactor(rating: number, gamesPlayed = 100): number {
  if (gamesPlayed < 20) return 40
  if (rating < 1400)    return 32
  if (rating < 1800)    return 24
  if (rating < 2200)    return 16
  return 10
}

// ─────────────────────────────────────────────────────────────
// EXPECTED SCORE (probability of winning)
// ─────────────────────────────────────────────────────────────
export function expectedScore(playerRating: number, opponentRating: number): number {
  return 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400))
}

// ─────────────────────────────────────────────────────────────
// ACTUAL SCORE
// ─────────────────────────────────────────────────────────────
function actualScore(result: DebateResult): number {
  switch (result) {
    case 'win':     return 1
    case 'draw':    return 0.5
    case 'loss':    return 0
    case 'forfeit': return 0.25  // worse than a loss (you didn't even compete)
  }
}

// ─────────────────────────────────────────────────────────────
// MAIN CALCULATION
// ─────────────────────────────────────────────────────────────
export function calculateEloChange(input: EloCalculationInput): EloCalculationOutput {
  const { playerRating, opponentRating, result, playerGamesPlayed = 100 } = input

  const k    = getKFactor(playerRating, playerGamesPlayed)
  const ea   = expectedScore(playerRating, opponentRating)
  const sa   = actualScore(result)
  const raw  = k * (sa - ea)

  // Anti-farming: diminishing returns when beating much weaker opponents
  const ratingDiff = playerRating - opponentRating
  let scaledDelta  = raw
  if (result === 'win' && ratingDiff > 200) {
    const dampeningFactor = Math.max(0.25, 1 - ((ratingDiff - 200) / 1000))
    scaledDelta = raw * dampeningFactor
  }

  const delta     = Math.round(scaledDelta)
  const newRating = Math.max(100, playerRating + delta)  // floor at 100

  return { newRating, delta, expectedScore: ea, kFactor: k }
}

// ─────────────────────────────────────────────────────────────
// DUAL CALCULATION (both players at once)
// ─────────────────────────────────────────────────────────────
export function calculateMatchElo(
  proRating:   number,
  conRating:   number,
  winner:      'pro' | 'con' | 'draw',
  proGames?:   number,
  conGames?:   number,
): {
  pro: EloCalculationOutput
  con: EloCalculationOutput
} {
  const proResult: DebateResult = winner === 'pro' ? 'win' : winner === 'draw' ? 'draw' : 'loss'
  const conResult: DebateResult = winner === 'con' ? 'win' : winner === 'draw' ? 'draw' : 'loss'

  return {
    pro: calculateEloChange({ playerRating: proRating, opponentRating: conRating, result: proResult, playerGamesPlayed: proGames }),
    con: calculateEloChange({ playerRating: conRating, opponentRating: proRating, result: conResult, playerGamesPlayed: conGames }),
  }
}

// ─────────────────────────────────────────────────────────────
// RANK THRESHOLDS
// ─────────────────────────────────────────────────────────────
export const ELO_RANKS = [
  { min: 0,    max: 1199, name: 'Unranked',   color: '#6b7280', icon: '⬜' },
  { min: 1200, max: 1399, name: 'Beginner',   color: '#22c55e', icon: '🟢' },
  { min: 1400, max: 1599, name: 'Intermediate', color: '#3b82f6', icon: '🔵' },
  { min: 1600, max: 1799, name: 'Advanced',   color: '#a855f7', icon: '🟣' },
  { min: 1800, max: 1999, name: 'Expert',     color: '#f59e0b', icon: '🟡' },
  { min: 2000, max: 2399, name: 'Master',     color: '#ef4444', icon: '🔴' },
  { min: 2400, max: Infinity, name: 'Grand Master', color: '#f97316', icon: '👑' },
] as const

export function getRank(rating: number) {
  return ELO_RANKS.find(r => rating >= r.min && rating <= r.max) ?? ELO_RANKS[0]
}

export function getRankProgress(rating: number): number {
  const rank = getRank(rating)
  if (rank.max === Infinity) return 100
  return Math.round(((rating - rank.min) / (rank.max - rank.min)) * 100)
}
