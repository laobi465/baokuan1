export const PLATFORMS = ['tiktok', 'amazon'] as const
export type Platform = (typeof PLATFORMS)[number]

export const COUNTRIES = ['US', 'GB', 'DE', 'FR', 'CA', 'AU'] as const
export type CountryCode = (typeof COUNTRIES)[number]

export const WINDOW_OPTIONS = ['7d', '30d', '120d'] as const
export type TrendWindow = (typeof WINDOW_OPTIONS)[number]

export const SCORE_WEIGHTS = { rank: 0.4, growth: 0.4, frequency: 0.2 }
export const DEFAULT_INTERVAL_MIN = 15
export const SNAPSHOT_RETENTION_DAYS = 90
export const CIRCUIT_FAILURE_THRESHOLD = 3
export const CIRCUIT_COOLDOWN_MIN = 10
