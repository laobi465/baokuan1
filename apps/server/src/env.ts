import { z } from 'zod'

const schema = z.object({
  ROLE: z.enum(['api', 'worker', 'all', 'updater']).default('api'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_SECRET: z.string().min(16),
  APP_VERSION: z.string().default('v0.0.0-dev'),
  APP_DIR: z.string().default('.'),
  GITHUB_REPO: z.string().default('trendpick/trendpick'),
  UPDATE_STATUS_FILE: z.string().default('./update-status.json'),
  GITHUB_TOKEN: z.string().optional().default(''),
})

export const env = schema.parse(process.env)
