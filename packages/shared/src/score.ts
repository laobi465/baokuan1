import { SCORE_WEIGHTS } from './constants'

export interface ScoreInput {
  rank: number
  maxRank: number
  growthPct: number | null
  seenDays7d: number
}

/** 综合热度分 0-100：排名(40%) + 增长率(40%) + 出现频率(20%) */
export function computeScore(input: ScoreInput): number {
  const { rank, maxRank, growthPct, seenDays7d } = input
  const denominator = Math.max(1, maxRank - 1)
  const rankScore = Math.max(0, 100 * (1 - (rank - 1) / denominator))
  const growthScore = Math.max(0, Math.min(500, growthPct ?? 0)) / 500 * 100
  const freqScore = Math.max(0, Math.min(7, seenDays7d)) / 7 * 100
  const raw =
    SCORE_WEIGHTS.rank * rankScore +
    SCORE_WEIGHTS.growth * growthScore +
    SCORE_WEIGHTS.frequency * freqScore
  return Math.round(raw)
}
