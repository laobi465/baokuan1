export declare const PLATFORMS: readonly ["tiktok", "amazon"];
export type Platform = (typeof PLATFORMS)[number];
export declare const COUNTRIES: readonly ["US", "GB", "DE", "FR", "CA", "AU"];
export type CountryCode = (typeof COUNTRIES)[number];
export declare const WINDOW_OPTIONS: readonly ["7d", "30d", "120d"];
export type TrendWindow = (typeof WINDOW_OPTIONS)[number];
export declare const SCORE_WEIGHTS: {
    rank: number;
    growth: number;
    frequency: number;
};
export declare const DEFAULT_INTERVAL_MIN = 15;
export declare const SNAPSHOT_RETENTION_DAYS = 90;
export declare const CIRCUIT_FAILURE_THRESHOLD = 3;
export declare const CIRCUIT_COOLDOWN_MIN = 10;
