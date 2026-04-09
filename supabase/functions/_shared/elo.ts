/**
 * ELO calculation — shared between Edge Functions and client lib.
 * Chess-style with configurable K-factor.
 */
export function calculateElo(
  ratingA: number,
  ratingB: number,
  result: 'win' | 'loss' | 'draw',
  kFactor = 24,
): { newRatingA: number; newRatingB: number; expectedA: number; expectedB: number } {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400))
  const expectedB = 1 - expectedA

  const scoreA = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0
  const scoreB = 1 - scoreA

  const newRatingA = Math.round(ratingA + kFactor * (scoreA - expectedA))
  const newRatingB = Math.round(ratingB + kFactor * (scoreB - expectedB))

  // Floor at 100 to prevent negative ELO
  return {
    newRatingA: Math.max(100, newRatingA),
    newRatingB: Math.max(100, newRatingB),
    expectedA,
    expectedB,
  }
}
