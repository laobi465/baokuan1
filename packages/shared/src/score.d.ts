export interface ScoreInput {
    rank: number;
    maxRank: number;
    growthPct: number | null;
    seenDays7d: number;
}
/** 综合热度分 0-100：排名(40%) + 增长率(40%) + 出现频率(20%) */
export declare function computeScore(input: ScoreInput): number;
