"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeScore = void 0;
const constants_1 = require("./constants");
/** 综合热度分 0-100：排名(40%) + 增长率(40%) + 出现频率(20%) */
function computeScore(input) {
    const { rank, maxRank, growthPct, seenDays7d } = input;
    const denominator = Math.max(1, maxRank - 1);
    const rankScore = Math.max(0, 100 * (1 - (rank - 1) / denominator));
    const growthScore = Math.max(0, Math.min(500, growthPct ?? 0)) / 500 * 100;
    const freqScore = Math.max(0, Math.min(7, seenDays7d)) / 7 * 100;
    const raw = constants_1.SCORE_WEIGHTS.rank * rankScore +
        constants_1.SCORE_WEIGHTS.growth * growthScore +
        constants_1.SCORE_WEIGHTS.frequency * freqScore;
    return Math.round(raw);
}
exports.computeScore = computeScore;
//# sourceMappingURL=score.js.map