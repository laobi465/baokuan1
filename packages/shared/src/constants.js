"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CIRCUIT_COOLDOWN_MIN = exports.CIRCUIT_FAILURE_THRESHOLD = exports.SNAPSHOT_RETENTION_DAYS = exports.DEFAULT_INTERVAL_MIN = exports.SCORE_WEIGHTS = exports.WINDOW_OPTIONS = exports.COUNTRIES = exports.PLATFORMS = void 0;
exports.PLATFORMS = ['tiktok', 'amazon'];
exports.COUNTRIES = ['US', 'GB', 'DE', 'FR', 'CA', 'AU'];
exports.WINDOW_OPTIONS = ['7d', '30d', '120d'];
exports.SCORE_WEIGHTS = { rank: 0.4, growth: 0.4, frequency: 0.2 };
exports.DEFAULT_INTERVAL_MIN = 15;
exports.SNAPSHOT_RETENTION_DAYS = 90;
exports.CIRCUIT_FAILURE_THRESHOLD = 3;
exports.CIRCUIT_COOLDOWN_MIN = 10;
//# sourceMappingURL=constants.js.map