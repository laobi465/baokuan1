# TrendPick 全量实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建可运行的生产级海外爆款选品平台（Next.js 前台 + Vite 超管后台 + NestJS API/Worker + PostgreSQL 16 + Redis），含 Docker 部署与一键安装。

**Architecture:** pnpm + Turborepo monorepo（apps/web、apps/admin、apps/server、packages/shared）。同一 server 镜像四角色（api/worker/all/updater，env ROLE 切换）；BullMQ 分钟级调度抓取 TikTok/Amazon 公开榜单，熔断降级；后台在线更新走 docker.sock + 独立 updater 容器，失败自动回滚。

**Tech Stack:** TS、React、Next.js 14(App Router/ISR/next-intl)、Vite、NestJS 10、Prisma 5、BullMQ 5、PostgreSQL 16、Redis 7、Tailwind CSS、自建 shadcn 风格组件、Vitest、Docker/GHCR、GitHub Actions。

**设计文档：** `docs/specs/2026-08-31-trendpick-design.md`、`docs/specs/2026-08-31-trendpick-page-design.md`（本计划实现其 P0+P1 全部范围）

---

## 全局约定

- 工作目录：repo root（git 仓库根）；git 提交统一 `git -c user.name="admin" -c user.email="admin@local" commit`
- 端口：web=3000，admin=3001，server api=4000，PostgreSQL=5432，Redis=6379
- Node 20 / pnpm 8；测试 Vitest；每个 Task 结束必须编译/测试通过并 commit
- UI 硬约束：无 emoji、无卡片左侧蓝描边、radius=6px、无深紫、仅浅色、响应式
- API：公开 `/api/*`；超管 `/api/admin/*`（AdminGuard，首登强制改密）；用户 `/api/auth|favorites|filters`
- 版本：`apps/server/VERSION`（构建注入 env APP_VERSION）
- shared 包路径别名 `@trendpick/shared` -> `packages/shared/src/index.ts`

---

## Phase A：脚手架

### Task 1: Monorepo 根骨架

**Files:** Create `pnpm-workspace.yaml`、`package.json`、`turbo.json`、`.gitignore`、`.npmrc`、`tsconfig.base.json`

- [ ] **Step 1: 写根配置**

`pnpm-workspace.yaml`：
```yaml
packages:
  - apps/*
  - packages/*
```

`package.json`：
```json
{
  "name": "trendpick",
  "private": true,
  "packageManager": "pnpm@8.15.0",
  "scripts": {
    "build": "turbo run build",
    "test": "turbo run test",
    "dev": "turbo run dev"
  },
  "devDependencies": {
    "turbo": "^2.0.0",
    "typescript": "^5.4.0"
  }
}
```

`turbo.json`：
```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**", ".next/**", "!.next/cache/**"] },
    "test": { "dependsOn": ["^build"] },
    "dev": { "cache": false, "persistent": true }
  }
}
```

`.npmrc`：
```
shamefully-hoist=true
strict-peer-dependencies=false
```

`tsconfig.base.json`：
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "moduleResolution": "node",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true
  }
}
```

`.gitignore`：
```
node_modules/
dist/
.next/
.turbo/
coverage/
*.log
.env
.env.local
backups/
.DS_Store
```

- [ ] **Step 2: 验证**：`pnpm install` 成功
- [ ] **Step 3: Commit**：`git add -A; git commit -m "chore: monorepo scaffolding"`

### Task 2: packages/shared（类型/常量/热度算法）

**Files:** Create `packages/shared/package.json`、`tsconfig.json`、`vitest.config.ts`、`src/index.ts`、`src/types.ts`、`src/constants.ts`、`src/score.ts`、`src/score.test.ts`

- [ ] **Step 1: 包配置**

`packages/shared/package.json`：
```json
{
  "name": "@trendpick/shared",
  "version": "0.1.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": { "build": "tsc -p tsconfig.json", "test": "vitest run" },
  "devDependencies": { "typescript": "^5.4.0", "vitest": "^1.6.0" }
}
```
`packages/shared/tsconfig.json`：
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "outDir": "dist", "rootDir": "src" },
  "include": ["src"]
}
```

- [ ] **Step 2: 类型与常量**

`src/constants.ts`：
```ts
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
```

`src/types.ts`：
```ts
import type { Platform, TrendWindow } from './constants'

/** 抓取适配器产出的原始商品（入库前） */
export interface RawProduct {
  sourceId: string
  platform: Platform
  externalId: string
  title: string
  url: string
  imageUrl: string
  price: number | null
  currency: string | null
  country: string
  category: string
  rank: number
  growthPct: number | null
  window: TrendWindow
  metrics: Record<string, number | string>
}

export interface ProductListItem {
  id: number
  slug: string
  platform: Platform
  title: string
  imageUrl: string
  price: number | null
  currency: string | null
  country: string
  category: string
  score: number
  rank: number | null
  growthPct: number | null
  pinned: boolean
  firstSeenAt: string
  lastSeenAt: string
  isNew: boolean
}

export interface SnapshotPoint {
  capturedAt: string
  rank: number
  growthPct: number | null
  score: number
}

export interface ProductDetail extends ProductListItem {
  url: string
  metrics: Record<string, number | string>
  snapshots: SnapshotPoint[]
  related: ProductListItem[]
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  lastSyncAt: string | null
}

export interface SiteInfo {
  siteName: string
  domain: string
  timezone: string
  languages: string[]
}
```

`src/score.ts`：
```ts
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
```

`src/index.ts`：
```ts
export * from './constants'
export * from './types'
export * from './score'
```

- [ ] **Step 3: 测试** `src/score.test.ts`：
```ts
import { describe, it, expect } from 'vitest'
import { computeScore } from './score'

describe('computeScore', () => {
  it('rank 1 + max growth + daily presence = 100', () => {
    expect(computeScore({ rank: 1, maxRank: 20, growthPct: 500, seenDays7d: 7 })).toBe(100)
  })
  it('caps growth above 500% and clamps negative to 0', () => {
    expect(computeScore({ rank: 1, maxRank: 20, growthPct: 9999, seenDays7d: 7 })).toBe(100)
    expect(computeScore({ rank: 1, maxRank: 20, growthPct: -50, seenDays7d: 7 })).toBe(60)
  })
  it('bottom rank with no growth scores low', () => {
    const s = computeScore({ rank: 20, maxRank: 20, growthPct: 0, seenDays7d: 1 })
    expect(s).toBeLessThanOrEqual(10)
  })
  it('single item batch does not divide by zero', () => {
    expect(Number.isFinite(computeScore({ rank: 1, maxRank: 1, growthPct: 10, seenDays7d: 1 }))).toBe(true)
  })
})
```
- [ ] **Step 4: 运行**：`cd packages/shared; pnpm install; pnpm vitest run` → 4 passed；`pnpm build` 产出 dist
- [ ] **Step 5: Commit**：`git add -A; git commit -m "feat(shared): types, constants, score algorithm"`

---

## Phase B：服务端核心

### Task 3: NestJS 骨架 + Prisma schema + seed

**Files:** Create `apps/server/package.json`、`tsconfig.json`、`nest-cli.json`、`vitest.config.ts`、`prisma/schema.prisma`、`src/main.ts`、`src/worker.ts`、`src/env.ts`、`src/health.controller.ts`、`src/app.module.ts`、`src/prisma/prisma.module.ts`、`src/prisma/prisma.service.ts`、`src/seed.ts`、`VERSION`、`.env.example`

- [ ] **Step 1: 包配置**

`apps/server/package.json`：
```json
{
  "name": "@trendpick/server",
  "version": "0.1.0",
  "scripts": {
    "build": "prisma generate && nest build && node -e \"require('fs').copyFileSync('VERSION','dist/VERSION')\"",
    "test": "vitest run",
    "dev": "nest start --watch",
    "migrate:deploy": "prisma migrate deploy"
  },
  "dependencies": {
    "@nestjs/common": "^10.3.0",
    "@nestjs/core": "^10.3.0",
    "@nestjs/jwt": "^10.2.0",
    "@nestjs/passport": "^10.0.3",
    "@nestjs/platform-express": "^10.3.0",
    "@prisma/client": "^5.14.0",
    "bcryptjs": "^2.4.3",
    "bullmq": "^5.4.0",
    "cheerio": "^1.0.0-rc.12",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.3.0",
    "@nestjs/schematics": "^10.1.0",
    "@nestjs/testing": "^10.3.0",
    "@types/bcryptjs": "^2.4.6",
    "@types/express": "^4.17.21",
    "@types/node": "^20.12.0",
    "@types/passport-jwt": "^4.0.1",
    "prisma": "^5.14.0",
    "typescript": "^5.4.0",
    "vitest": "^1.6.0"
  }
}
```
`apps/server/nest-cli.json`：
```json
{
  "collection": "@nestjs/schematics",
  "sourceRoot": "src"
}
```
`apps/server/tsconfig.json`：
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "baseUrl": "./",
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "sourceMap": true,
    "paths": { "@trendpick/shared": ["../../packages/shared/src/index.ts"] }
  },
  "include": ["src"]
}
```
`apps/server/vitest.config.ts`：
```ts
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
  resolve: {
    alias: { '@trendpick/shared': resolve(__dirname, '../../packages/shared/src/index.ts') },
  },
})
```
`apps/server/VERSION`：`1.0.0`
`apps/server/.env.example`：
```
ROLE=api
PORT=4000
DATABASE_URL=postgresql://trendpick:CHANGE_ME@localhost:5432/trendpick
REDIS_URL=redis://localhost:6379
JWT_SECRET=CHANGE_ME_AT_LEAST_16_CHARS
APP_VERSION=1.0.0
APP_DIR=/opt/trendpick
GITHUB_REPO=CHANGE_ME/trendpick
UPDATE_STATUS_FILE=/var/lib/trendpick/update-status.json
```

- [ ] **Step 2: Prisma schema**

`prisma/schema.prisma`：
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Admin {
  id                 Int      @id @default(autoincrement())
  email              String   @unique
  passwordHash       String
  mustChangePassword Boolean  @default(true)
  createdAt          DateTime @default(now())
}

model User {
  id           Int           @id @default(autoincrement())
  email        String        @unique
  passwordHash String
  status       String        @default("active")
  plan         String        @default("free")
  createdAt    DateTime      @default(now())
  favorites    Favorite[]
  savedFilters SavedFilter[]
}

model Product {
  id          Int               @id @default(autoincrement())
  platform    String
  externalId  String
  slug        String            @unique
  title       String
  url         String
  imageUrl    String
  price       Float?
  currency    String?
  country     String
  category    String
  score       Int               @default(0)
  rank        Int?
  growthPct   Float?
  pinned      Boolean           @default(false)
  hidden      Boolean           @default(false)
  firstSeenAt DateTime          @default(now())
  lastSeenAt  DateTime          @default(now())
  snapshots   ProductSnapshot[]

  @@unique([platform, externalId])
  @@index([score])
  @@index([platform, country, category])
  @@index([lastSeenAt])
}

model ProductSnapshot {
  id         Int      @id @default(autoincrement())
  productId  Int
  product    Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  sourceId   String
  rank       Int
  growthPct  Float?
  metrics    Json
  capturedAt DateTime @default(now())

  @@index([capturedAt])
  @@index([productId, capturedAt])
}

model Favorite {
  id        Int      @id @default(autoincrement())
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  productId Int
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())

  @@unique([userId, productId])
}

model SavedFilter {
  id        Int      @id @default(autoincrement())
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name      String
  queryJson Json
  createdAt DateTime @default(now())
}

model SourceConfig {
  id          String   @id
  name        String
  enabled     Boolean  @default(true)
  intervalMin Int      @default(15)
  countries   String   @default("US")
  categories  String   @default("")
  updatedAt   DateTime @updatedAt
}

model SourceHealth {
  sourceId           String    @id
  status             String    @default("healthy")
  consecutiveFailures Int      @default(0)
  lastSuccessAt      DateTime?
  lastFailureAt      DateTime?
  lastError          String?
  lastRunAt          DateTime?
  updatedAt          DateTime  @updatedAt
}

model Setting {
  key       String   @id
  value     Json
  updatedAt DateTime @updatedAt
}

model UpdateLog {
  id          Int       @id @default(autoincrement())
  fromVersion String
  toVersion   String
  status      String    @default("running")
  log         String?
  startedAt   DateTime  @default(now())
  finishedAt  DateTime?
}
```

- [ ] **Step 3: 引导代码**

`src/env.ts`：
```ts
import { z } from 'zod'

const schema = z.object({
  ROLE: z.enum(['api', 'worker', 'all', 'updater']).default('api'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_SECRET: z.string().min(16),
  APP_VERSION: z.string().default('0.0.0-dev'),
  APP_DIR: z.string().default('/opt/trendpick'),
  GITHUB_REPO: z.string().default('trendpick/trendpick'),
  UPDATE_STATUS_FILE: z.string().default('/var/lib/trendpick/update-status.json'),
})

export const env = schema.parse(process.env)
```

`src/prisma/prisma.service.ts`：
```ts
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect()
  }
  async onModuleDestroy() {
    await this.$disconnect()
  }
}
```

`src/prisma/prisma.module.ts`：
```ts
import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service'

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
```

`src/seed.ts`（首启种子：admin/admin123 + 3 个数据源 + 默认设置）：
```ts
import { PrismaClient } from '@prisma/client'
import { hash } from 'bcryptjs'

export async function seed(prisma: PrismaClient) {
  if ((await prisma.admin.count()) === 0) {
    await prisma.admin.create({
      data: {
        email: 'admin@example.com',
        passwordHash: await hash('admin123', 10),
        mustChangePassword: true,
      },
    })
  }
  const sources = [
    { id: 'tiktok-top', name: 'TikTok Creative Center Top Products', countries: 'US' },
    { id: 'amazon-movers', name: 'Amazon Movers & Shakers', countries: 'US' },
    { id: 'amazon-best', name: 'Amazon Best Sellers', countries: 'US' },
  ]
  for (const s of sources) {
    await prisma.sourceConfig.upsert({
      where: { id: s.id },
      update: {},
      create: { ...s, intervalMin: 15, categories: '' },
    })
    await prisma.sourceHealth.upsert({
      where: { sourceId: s.id },
      update: {},
      create: { sourceId: s.id },
    })
  }
  const settings: Record<string, unknown> = {
    siteName: 'TrendPick',
    domain: '',
    timezone: 'UTC',
    languages: ['en'],
    defaultIntervalMin: 15,
    seoTitleTemplate: '%s | TrendPick',
    seoDescription: 'Real-time trending products from TikTok Shop and Amazon for e-commerce product research.',
    robotsEnabled: true,
  }
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as object },
    })
  }
}
```

`src/health.controller.ts`：
```ts
import { Controller, Get } from '@nestjs/common'
import { env } from './env'

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { ok: true, version: env.APP_VERSION, role: env.ROLE }
  }
}
```

`src/app.module.ts`（Phase B 先只挂已存在模块，后续 Task 逐个补 import）：
```ts
import { Module } from '@nestjs/common'
import { PrismaModule } from './prisma/prisma.module'
import { HealthController } from './health.controller'

@Module({
  imports: [PrismaModule],
  controllers: [HealthController],
})
export class AppModule {}
```

`src/main.ts`（api/all 角色：HTTP + seed）：
```ts
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { PrismaService } from './prisma/prisma.service'
import { seed } from './seed'
import { env } from './env'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api')
  app.enableCors()
  await seed(app.get(PrismaService))
  await app.listen(env.PORT)
  console.log(`[api] listening on :${env.PORT} v${env.APP_VERSION}`)
}

if (env.ROLE !== 'worker' && env.ROLE !== 'updater') {
  bootstrap()
}
```

`src/worker.ts`（worker 角色：无 HTTP 上下文，跑抓取运行时）：
```ts
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { env } from './env'

async function main() {
  await NestFactory.createApplicationContext(AppModule)
  console.log(`[worker] running v${env.APP_VERSION}`)
  await new Promise(() => {})
}

if (env.ROLE === 'worker') {
  main()
}
```

- [ ] **Step 4: 验证**：`cd apps/server; pnpm install; npx prisma generate; npx tsc --noEmit -p tsconfig.json` → 0 errors
- [ ] **Step 5: Commit**：`git add -A; git commit -m "feat(server): nestjs bootstrap, prisma schema, seed"`

### Task 4: 管理员认证（JWT + 首登强制改密）

**Files:** Create `src/admin-auth/` 下 `admin-auth.module.ts`、`admin-auth.service.ts`、`admin-auth.controller.ts`、`jwt.strategy.ts`、`admin.guard.ts`、`dto.ts`、`admin-auth.service.test.ts`

- [ ] **Step 1: DTO** `dto.ts`：
```ts
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator'

export class AdminLoginDto {
  @IsEmail()
  email: string

  @IsString()
  @MinLength(1)
  password: string
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword: string

  @IsString()
  @MinLength(8)
  @MaxLength(64)
  newPassword: string
}
```

- [ ] **Step 2: Service** `admin-auth.service.ts`：
```ts
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { compare, hash } from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service'
import { AdminLoginDto, ChangePasswordDto } from './dto'

@Injectable()
export class AdminAuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async login(dto: AdminLoginDto) {
    const admin = await this.prisma.admin.findUnique({ where: { email: dto.email.toLowerCase() } })
    if (!admin || !(await compare(dto.password, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials')
    }
    const token = await this.jwt.signAsync({ sub: admin.id, typ: 'admin' })
    return { token, mustChangePassword: admin.mustChangePassword }
  }

  async changePassword(adminId: number, dto: ChangePasswordDto) {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } })
    if (!admin || !(await compare(dto.currentPassword, admin.passwordHash))) {
      throw new ForbiddenException('Current password is incorrect')
    }
    await this.prisma.admin.update({
      where: { id: adminId },
      data: { passwordHash: await hash(dto.newPassword, 10), mustChangePassword: false },
    })
    return { ok: true }
  }

  async getProfile(adminId: number) {
    const a = await this.prisma.admin.findUniqueOrThrow({ where: { id: adminId } })
    return { id: a.id, email: a.email, mustChangePassword: a.mustChangePassword }
  }
}
```

- [ ] **Step 3: Guard + Strategy**

`jwt.strategy.ts`：
```ts
import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { env } from '../env'

@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: env.JWT_SECRET,
    })
  }

  validate(payload: { sub: number; typ: string }) {
    if (payload.typ !== 'admin') throw new UnauthorizedException()
    return { adminId: payload.sub, typ: payload.typ }
  }
}
```

`admin.guard.ts`（首登未改密时，除改密/资料接口外全部 403 + 错误码）：
```ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class AdminGuard extends AuthGuard('admin-jwt') implements CanActivate {
  constructor(private prisma: PrismaService) {
    super()
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const ok = (await super.canActivate(context)) as boolean
    if (!ok) return false
    const req = context.switchToHttp().getRequest()
    const path: string = req.path ?? ''
    if (path.endsWith('/auth/change-password') || path.endsWith('/auth/profile')) return true
    const admin = await this.prisma.admin.findUnique({ where: { id: req.user.adminId } })
    if (admin?.mustChangePassword) {
      throw new ForbiddenException({
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'Password change required before using the admin API',
      })
    }
    return true
  }
}
```

- [ ] **Step 4: Controller + Module**

`admin-auth.controller.ts`：
```ts
import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common'
import { Request } from 'express'
import { AdminAuthService } from './admin-auth.service'
import { AdminLoginDto, ChangePasswordDto } from './dto'
import { AdminGuard } from './admin.guard'

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private svc: AdminAuthService) {}

  @Post('login')
  login(@Body() dto: AdminLoginDto) {
    return this.svc.login(dto)
  }

  @UseGuards(AdminGuard)
  @Post('change-password')
  change(@Req() req: Request, @Body() dto: ChangePasswordDto) {
    return this.svc.changePassword((req.user as any).adminId, dto)
  }

  @UseGuards(AdminGuard)
  @Get('profile')
  profile(@Req() req: Request) {
    return this.svc.getProfile((req.user as any).adminId)
  }
}
```

`admin-auth.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { AdminAuthController } from './admin-auth.controller'
import { AdminAuthService } from './admin-auth.service'
import { AdminGuard } from './admin.guard'
import { AdminJwtStrategy } from './jwt.strategy'
import { env } from '../env'

@Module({
  imports: [JwtModule.register({ secret: env.JWT_SECRET, signOptions: { expiresIn: '12h' } })],
  controllers: [AdminAuthController],
  providers: [AdminAuthService, AdminJwtStrategy, AdminGuard],
  exports: [AdminGuard, JwtModule],
})
export class AdminAuthModule {}
```

- [ ] **Step 5: 测试** `admin-auth.service.test.ts`：
```ts
import { describe, expect, it, vi } from 'vitest'
import { hash } from 'bcryptjs'
import { AdminAuthService } from './admin-auth.service'

function makeService(admin: any) {
  const prisma: any = {
    admin: {
      findUnique: vi.fn().mockResolvedValue(admin),
      update: vi.fn().mockResolvedValue({}),
    },
  }
  const jwt: any = { signAsync: vi.fn().mockResolvedValue('tok') }
  return new AdminAuthService(prisma, jwt)
}

describe('AdminAuthService', () => {
  it('login rejects wrong password', async () => {
    const realHash = await hash('admin123', 4)
    const svc = makeService({ id: 1, email: 'a@a.com', passwordHash: realHash, mustChangePassword: true })
    await expect(svc.login({ email: 'a@a.com', password: 'wrong' })).rejects.toThrow()
  })

  it('login returns token and flag', async () => {
    const realHash = await hash('admin123', 4)
    const svc = makeService({ id: 1, email: 'a@a.com', passwordHash: realHash, mustChangePassword: true })
    expect(await svc.login({ email: 'a@a.com', password: 'admin123' })).toEqual({ token: 'tok', mustChangePassword: true })
  })

  it('change password verifies current', async () => {
    const realHash = await hash('old12345', 4)
    const prisma: any = { admin: { findUnique: vi.fn().mockResolvedValue({ id: 1, passwordHash: realHash }), update: vi.fn() } }
    const svc = new AdminAuthService(prisma, {} as any)
    await expect(svc.changePassword(1, { currentPassword: 'wrong', newPassword: 'newpass12' })).rejects.toThrow()
  })
})
```
运行：`pnpm vitest run src/admin-auth` → 3 passed
- [ ] **Step 6: Commit**：`git add -A; git commit -m "feat(server): admin auth with forced password change"`

### Task 5: 商品公开 API + Meta

**Files:** Create `src/products/products.module.ts`、`products.controller.ts`、`products.service.ts`、`slug.ts`、`slug.test.ts`、`meta.controller.ts`

- [ ] **Step 1: slug 工具 + 测试**

`slug.ts`：
```ts
import { createHash } from 'crypto'

/** 标题转语义 slug；平台+externalId 哈希后缀防冲突 */
export function buildSlug(title: string, platform: string, externalId: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60)
      .replace(/-$/, '') || 'product'
  const suffix = createHash('sha1').update(`${platform}:${externalId}`).digest('hex').slice(0, 6)
  return `${base}-${suffix}`
}
```

`slug.test.ts`：
```ts
import { describe, expect, it } from 'vitest'
import { buildSlug } from './slug'

describe('buildSlug', () => {
  it('makes url-safe slug with stable suffix', () => {
    const a = buildSlug('Wireless Earbuds Pro!!', 'tiktok', '123')
    expect(a).toMatch(/^wireless-earbuds-pro-[a-f0-9]{6}$/)
    expect(a).toBe(buildSlug('Wireless Earbuds Pro!!', 'tiktok', '123'))
  })
  it('falls back for non-latin titles', () => {
    const s = buildSlug('手机壳', 'tiktok', '9')
    expect(s).toMatch(/^(product-)?[a-f0-9]{6}$/)
  })
})
```
运行 → 2 passed

- [ ] **Step 2: Service** `products.service.ts`：
```ts
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

export interface ProductQuery {
  platform?: string
  country?: string
  category?: string
  window?: string
  minGrowth?: number
  minPrice?: number
  maxPrice?: number
  sort?: 'score' | 'growth' | 'price' | 'newest'
  page?: number
  pageSize?: number
}

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async list(q: ProductQuery) {
    const page = Math.max(1, q.page ?? 1)
    const pageSize = Math.min(60, Math.max(1, q.pageSize ?? 24))
    const where: Record<string, unknown> = { hidden: false }
    if (q.platform) where.platform = q.platform
    if (q.country) where.country = q.country
    if (q.category) where.category = q.category
    if (q.minGrowth != null) where.growthPct = { gte: q.minGrowth }
    if (q.minPrice != null || q.maxPrice != null) {
      where.price = {
        ...(q.minPrice != null && { gte: q.minPrice }),
        ...(q.maxPrice != null && { lte: q.maxPrice }),
      }
    }
    const orderBy: Record<string, string> =
      q.sort === 'growth'
        ? { growthPct: 'desc' }
        : q.sort === 'price'
          ? { price: 'asc' }
          : q.sort === 'newest'
            ? { firstSeenAt: 'desc' }
            : { pinned: 'desc', score: 'desc' }
    const [items, total, lastSyncAt] = await Promise.all([
      this.prisma.product.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
      this.prisma.product.count({ where }),
      this.lastSyncAt(),
    ])
    return { items: items.map(toListItem), total, page, pageSize, lastSyncAt }
  }

  async detail(slug: string) {
    const p = await this.prisma.product.findUnique({
      where: { slug },
      include: { snapshots: { orderBy: { capturedAt: 'asc' }, take: 192 } },
    })
    if (!p || p.hidden) return null
    const latest = p.snapshots[p.snapshots.length - 1]
    const related = await this.prisma.product.findMany({
      where: { category: p.category, hidden: false, id: { not: p.id } },
      orderBy: { score: 'desc' },
      take: 6,
    })
    const snapshots = p.snapshots.map((s) => ({
      capturedAt: s.capturedAt.toISOString(),
      rank: s.rank,
      growthPct: s.growthPct,
      score: readMetric(s.metrics, 'score'),
    }))
    return {
      ...toListItem(p),
      url: p.url,
      metrics: (latest?.metrics ?? {}) as Record<string, number | string>,
      snapshots,
      related: related.map(toListItem),
    }
  }

  private async lastSyncAt(): Promise<string | null> {
    const h = await this.prisma.sourceHealth.findFirst({ orderBy: { lastSuccessAt: 'desc' } })
    return h?.lastSuccessAt?.toISOString() ?? null
  }
}

function readMetric(metrics: unknown, key: string): number {
  const m = (metrics ?? {}) as Record<string, unknown>
  return typeof m[key] === 'number' ? (m[key] as number) : 0
}

function toListItem(p: {
  id: number; slug: string; platform: string; title: string; imageUrl: string
  price: number | null; currency: string | null; country: string; category: string
  score: number; rank: number | null; growthPct: number | null; pinned: boolean
  firstSeenAt: Date; lastSeenAt: Date
}) {
  const isNew = Date.now() - new Date(p.firstSeenAt).getTime() < 24 * 3600 * 1000
  return {
    id: p.id, slug: p.slug, platform: p.platform, title: p.title, imageUrl: p.imageUrl,
    price: p.price, currency: p.currency, country: p.country, category: p.category,
    score: p.score, rank: p.rank, growthPct: p.growthPct, pinned: p.pinned,
    firstSeenAt: p.firstSeenAt.toISOString(), lastSeenAt: p.lastSeenAt.toISOString(), isNew,
  }
}
```

- [ ] **Step 3: Controller + Module**

`products.controller.ts`：
```ts
import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common'
import { ProductQuery, ProductsService } from './products.service'

@Controller('products')
export class ProductsController {
  constructor(private svc: ProductsService) {}

  @Get()
  list(@Query() q: ProductQuery) {
    return this.svc.list(q)
  }

  @Get(':slug')
  async detail(@Param('slug') slug: string) {
    const d = await this.svc.detail(slug)
    if (!d) throw new NotFoundException('Product not found')
    return d
  }
}
```

`meta.controller.ts`：
```ts
import { Controller, Get } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Controller('meta')
export class MetaController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async meta() {
    const [cats, ctry] = await Promise.all([
      this.prisma.product.findMany({ select: { category: true }, distinct: ['category'], take: 100 }),
      this.prisma.product.findMany({ select: { country: true }, distinct: ['country'], take: 50 }),
    ])
    return {
      platforms: ['tiktok', 'amazon'],
      countries: ctry.map((c) => c.country).filter(Boolean),
      categories: cats.map((c) => c.category).filter(Boolean),
      windows: ['7d', '30d', '120d'],
    }
  }
}
```

`products.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { MetaController } from './meta.controller'
import { ProductsController } from './products.controller'
import { ProductsService } from './products.service'

@Module({
  controllers: [ProductsController, MetaController],
  providers: [ProductsService],
})
export class ProductsModule {}
```

把 `ProductsModule`、`AdminAuthModule` 加入 `app.module.ts` imports。
- [ ] **Step 4: 验证**：`npx tsc --noEmit -p tsconfig.json` → 0 errors
- [ ] **Step 5: Commit**：`git add -A; git commit -m "feat(server): public products API, meta, seo slug"`

### Task 6: 数据源管理 API（配置 + 健康 + 仪表盘）

**Files:** Create `src/sources/sources.module.ts`、`sources.controller.ts`、`sources.service.ts`、`dashboard.controller.ts`

- [ ] **Step 1: Service** `sources.service.ts`：
```ts
import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class SourcesService {
  constructor(private prisma: PrismaService) {}

  async list() {
    const [configs, healths] = await Promise.all([
      this.prisma.sourceConfig.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.sourceHealth.findMany(),
    ])
    const healthMap = new Map(healths.map((h) => [h.sourceId, h]))
    return configs.map((c) => {
      const h = healthMap.get(c.id)
      return {
        id: c.id,
        name: c.name,
        enabled: c.enabled,
        intervalMin: c.intervalMin,
        countries: c.countries.split(',').filter(Boolean),
        categories: c.categories.split(',').filter(Boolean),
        health: {
          status: h?.status ?? 'unknown',
          consecutiveFailures: h?.consecutiveFailures ?? 0,
          lastSuccessAt: h?.lastSuccessAt?.toISOString() ?? null,
          lastFailureAt: h?.lastFailureAt?.toISOString() ?? null,
          lastError: h?.lastError ?? null,
        },
      }
    })
  }

  async update(id: string, dto: { enabled?: boolean; intervalMin?: number; countries?: string[]; categories?: string[] }) {
    const data: Record<string, unknown> = {}
    if (dto.enabled != null) data.enabled = dto.enabled
    if (dto.intervalMin != null) data.intervalMin = Math.min(120, Math.max(5, dto.intervalMin))
    if (dto.countries) data.countries = dto.countries.join(',')
    if (dto.categories) data.categories = dto.categories.join(',')
    try {
      return await this.prisma.sourceConfig.update({ where: { id }, data })
    } catch {
      throw new NotFoundException('Source not found')
    }
  }

  async resetCircuit(id: string) {
    await this.prisma.sourceHealth.update({
      where: { sourceId: id },
      data: { status: 'healthy', consecutiveFailures: 0, lastError: null },
    })
    return { ok: true }
  }
}
```

- [ ] **Step 2: Controller** `sources.controller.ts`：
```ts
import { Body, Controller, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common'
import { Request } from 'express'
import { AdminGuard } from '../admin-auth/admin.guard'
import { SourcesService } from './sources.service'

@UseGuards(AdminGuard)
@Controller('admin/sources')
export class SourcesController {
  constructor(private svc: SourcesService) {}

  @Get()
  list() {
    return this.svc.list()
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: { enabled?: boolean; intervalMin?: number; countries?: string[]; categories?: string[] }) {
    return this.svc.update(id, dto)
  }

  @Post(':id/reset')
  reset(@Param('id') id: string) {
    return this.svc.resetCircuit(id)
  }
}
```

- [ ] **Step 3: 仪表盘** `dashboard.controller.ts`：
```ts
import { Controller, Get, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { PrismaService } from '../prisma/prisma.service'
import { env } from '../env'

@UseGuards(AdminGuard)
@Controller('admin/dashboard')
export class DashboardController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async stats() {
    const [productCount, userCount, healths, running] = await Promise.all([
      this.prisma.product.count({ where: { hidden: false } }),
      this.prisma.user.count(),
      this.prisma.sourceHealth.findMany(),
      this.prisma.updateLog.findFirst({ where: { status: 'running' } }),
    ])
    const lastSync = healths.reduce<Date | null>((m, h) => {
      if (!h.lastSuccessAt) return m
      return !m || h.lastSuccessAt > m ? h.lastSuccessAt : m
    }, null)
    const failing = healths.filter((h) => h.status !== 'healthy').length
    const successRate = healths.length ? Math.round((100 * (healths.length - failing)) / healths.length) : 0
    const weekAgo = new Date(Date.now() - 7 * 86400000)
    const newThisWeek = await this.prisma.product.count({ where: { firstSeenAt: { gte: weekAgo } } })
    return {
      productCount,
      userCount,
      failing,
      successRate,
      lastSyncAt: lastSync?.toISOString() ?? null,
      newThisWeek,
      version: env.APP_VERSION,
      updating: !!running,
      sources: healths.map((h) => ({
        sourceId: h.sourceId,
        status: h.status,
        consecutiveFailures: h.consecutiveFailures,
        lastSuccessAt: h.lastSuccessAt?.toISOString() ?? null,
        lastFailureAt: h.lastFailureAt?.toISOString() ?? null,
        lastError: h.lastError,
      })),
    }
  }

  @Get('products-trend')
  async productsTrend() {
    const days: { date: string; count: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(Date.now() - i * 86400000)
      dayStart.setUTCHours(0, 0, 0, 0)
      const dayEnd = new Date(dayStart.getTime() + 86400000)
      const count = await this.prisma.product.count({ where: { firstSeenAt: { gte: dayStart, lt: dayEnd } } })
      days.push({ date: dayStart.toISOString().slice(0, 10), count })
    }
    return { days }
  }
}
```

`sources.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { DashboardController } from './dashboard.controller'
import { SourcesController } from './sources.controller'
import { SourcesService } from './sources.service'

@Module({
  controllers: [SourcesController, DashboardController],
  providers: [SourcesService],
})
export class SourcesModule {}
```
把 `SourcesModule` 加入 app.module imports。
- [ ] **Step 4: Commit**：`git add -A; git commit -m "feat(server): source admin API and dashboard stats"`

### Task 7: 站点设置 API

**Files:** Create `src/settings/settings.module.ts`、`settings.controller.ts`、`settings.service.ts`

- [ ] **Step 1: Service** `settings.service.ts`：
```ts
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

export interface SiteSettings {
  siteName: string
  domain: string
  timezone: string
  languages: string[]
  defaultIntervalMin: number
  seoTitleTemplate: string
  seoDescription: string
  robotsEnabled: boolean
}

const DEFAULTS: SiteSettings = {
  siteName: 'TrendPick',
  domain: '',
  timezone: 'UTC',
  languages: ['en'],
  defaultIntervalMin: 15,
  seoTitleTemplate: '%s | TrendPick',
  seoDescription: 'Real-time trending products from TikTok Shop and Amazon for e-commerce product research.',
  robotsEnabled: true,
}

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async get(): Promise<SiteSettings> {
    const rows = await this.prisma.setting.findMany()
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]))
    return { ...DEFAULTS, ...(map as Partial<SiteSettings>) } as SiteSettings
  }

  async update(patch: Partial<SiteSettings>): Promise<SiteSettings> {
    for (const [k, v] of Object.entries(patch)) {
      if (!(k in DEFAULTS) || v === undefined) continue
      await this.prisma.setting.upsert({
        where: { key: k },
        update: { value: v as object },
        create: { key: k, value: v as object },
      })
    }
    return this.get()
  }
}
```

- [ ] **Step 2: Controller** `settings.controller.ts`：
```ts
import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { SettingsService } from './settings.service'

@Controller('settings')
export class SettingsController {
  constructor(private svc: SettingsService) {}

  @Get()
  get() {
    return this.svc.get() // 公开：前台 SSR 读取
  }

  @UseGuards(AdminGuard)
  @Put('admin')
  update(@Body() patch: Record<string, unknown>) {
    return this.svc.update(patch as any)
  }
}
```

`settings.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { SettingsController } from './settings.controller'
import { SettingsService } from './settings.service'

@Module({
  controllers: [SettingsController],
  providers: [SettingsService],
})
export class SettingsModule {}
```
加入 app.module imports。
- [ ] **Step 3: Commit**：`git add -A; git commit -m "feat(server): site settings API"`

### Task 8: 用户认证 + 收藏 + 保存筛选器 + 管理端用户

**Files:** Create `src/user-auth/`（`user-auth.module.ts`、`user-auth.service.ts`、`user-auth.controller.ts`、`user-jwt.strategy.ts`、`user.guard.ts`、`dto.ts`、`admin-users.controller.ts`）与 `src/favorites/`（`favorites.module.ts`、`favorites.controller.ts`、`favorites.service.ts`）

- [ ] **Step 1: DTO** `user-auth/dto.ts`：
```ts
import { IsEmail, IsString, MinLength } from 'class-validator'

export class RegisterDto {
  @IsEmail()
  email: string

  @IsString()
  @MinLength(8)
  password: string
}

export class LoginDto {
  @IsEmail()
  email: string

  @IsString()
  password: string
}
```

- [ ] **Step 2: Service** `user-auth.service.ts`：
```ts
import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { compare, hash } from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service'
import { LoginDto, RegisterDto } from './dto'

@Injectable()
export class UserAuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase()
    const exists = await this.prisma.user.findUnique({ where: { email } })
    if (exists) throw new ConflictException('Email already registered')
    const user = await this.prisma.user.create({ data: { email, passwordHash: await hash(dto.password, 10) } })
    return this.issue(user.id)
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } })
    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials')
    }
    if (user.status !== 'active') throw new ForbiddenException('Account disabled')
    return this.issue(user.id)
  }

  private async issue(userId: number) {
    const token = await this.jwt.signAsync({ sub: userId, typ: 'user' })
    return { token }
  }
}
```

- [ ] **Step 3: Strategy + Guard**

`user-jwt.strategy.ts`：
```ts
import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { env } from '../env'

@Injectable()
export class UserJwtStrategy extends PassportStrategy(Strategy, 'user-jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: env.JWT_SECRET,
    })
  }

  validate(payload: { sub: number; typ: string }) {
    if (payload.typ !== 'user') throw new UnauthorizedException()
    return { userId: payload.sub }
  }
}
```

`user.guard.ts`：
```ts
import { Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'

@Injectable()
export class UserGuard extends AuthGuard('user-jwt') {}
```

- [ ] **Step 4: Controller + 管理端用户** `user-auth.controller.ts`：
```ts
import { Body, Controller, Post } from '@nestjs/common'
import { UserAuthService } from './user-auth.service'
import { LoginDto, RegisterDto } from './dto'

@Controller('auth')
export class UserAuthController {
  constructor(private svc: UserAuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.svc.register(dto)
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.svc.login(dto)
  }
}
```

`admin-users.controller.ts`：
```ts
import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { PrismaService } from '../prisma/prisma.service'

@UseGuards(AdminGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.user.findMany({
      select: { id: true, email: true, status: true, plan: true, createdAt: true, _count: { select: { favorites: true } } },
      orderBy: { createdAt: 'desc' },
    })
  }

  @Put(':id/status')
  setStatus(@Param('id') id: number, @Body() body: { status: 'active' | 'disabled' }) {
    return this.prisma.user.update({ where: { id }, data: { status: body.status } })
  }
}
```

`user-auth.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { AdminUsersController } from './admin-users.controller'
import { UserAuthController } from './user-auth.controller'
import { UserAuthService } from './user-auth.service'
import { UserJwtStrategy } from './user-jwt.strategy'
import { UserGuard } from './user.guard'
import { env } from '../env'

@Module({
  imports: [JwtModule.register({ secret: env.JWT_SECRET, signOptions: { expiresIn: '7d' } })],
  controllers: [UserAuthController, AdminUsersController],
  providers: [UserAuthService, UserJwtStrategy, UserGuard],
  exports: [UserGuard, JwtModule],
})
export class UserAuthModule {}
```

- [ ] **Step 5: 收藏 + 筛选器**

`favorites.service.ts`：
```ts
import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class FavoritesService {
  constructor(private prisma: PrismaService) {}

  async list(userId: number) {
    const favs = await this.prisma.favorite.findMany({
      where: { userId },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
    })
    const items = favs.map((f) => f.product).filter((p) => !p.hidden)
    return { items: items.map(toListItem) }
  }

  async add(userId: number, productId: number) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } })
    if (!product) throw new NotFoundException('Product not found')
    await this.prisma.favorite.upsert({
      where: { userId_productId: { userId, productId } },
      update: {},
      create: { userId, productId },
    })
    return { ok: true }
  }

  async remove(userId: number, productId: number) {
    await this.prisma.favorite.deleteMany({ where: { userId, productId } })
    return { ok: true }
  }

  listFilters(userId: number) {
    return this.prisma.savedFilter.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })
  }

  saveFilter(userId: number, name: string, query: Record<string, unknown>) {
    return this.prisma.savedFilter.create({ data: { userId, name, queryJson: query as object } })
  }

  async removeFilter(userId: number, id: number) {
    await this.prisma.savedFilter.deleteMany({ where: { id, userId } })
    return { ok: true }
  }
}

function toListItem(p: {
  id: number; slug: string; platform: string; title: string; imageUrl: string
  price: number | null; currency: string | null; country: string; category: string
  score: number; rank: number | null; growthPct: number | null; pinned: boolean
  firstSeenAt: Date; lastSeenAt: Date
}) {
  const isNew = Date.now() - new Date(p.firstSeenAt).getTime() < 24 * 3600 * 1000
  return {
    id: p.id, slug: p.slug, platform: p.platform, title: p.title, imageUrl: p.imageUrl,
    price: p.price, currency: p.currency, country: p.country, category: p.category,
    score: p.score, rank: p.rank, growthPct: p.growthPct, pinned: p.pinned,
    firstSeenAt: p.firstSeenAt.toISOString(), lastSeenAt: p.lastSeenAt.toISOString(), isNew,
  }
}
```

`favorites.controller.ts`：
```ts
import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common'
import { Request } from 'express'
import { UserGuard } from '../user-auth/user.guard'
import { FavoritesService } from './favorites.service'

@UseGuards(UserGuard)
@Controller('favorites')
export class FavoritesController {
  constructor(private svc: FavoritesService) {}

  @Get()
  list(@Req() req: Request) {
    return this.svc.list((req.user as any).userId)
  }

  @Post()
  add(@Req() req: Request, @Body() b: { productId: number }) {
    return this.svc.add((req.user as any).userId, b.productId)
  }

  @Delete(':productId')
  remove(@Req() req: Request, @Param('productId') productId: number) {
    return this.svc.remove((req.user as any).userId, productId)
  }
}

@UseGuards(UserGuard)
@Controller('filters')
export class SavedFilterController {
  constructor(private svc: FavoritesService) {}

  @Get()
  list(@Req() req: Request) {
    return this.svc.listFilters((req.user as any).userId)
  }

  @Post()
  create(@Req() req: Request, @Body() b: { name: string; query: Record<string, unknown> }) {
    return this.svc.saveFilter((req.user as any).userId, b.name, b.query)
  }

  @Delete(':id')
  remove(@Req() req: Request, @Param('id') id: number) {
    return this.svc.removeFilter((req.user as any).userId, id)
  }
}
```

`favorites.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { FavoritesController, SavedFilterController } from './favorites.controller'
import { FavoritesService } from './favorites.service'

@Module({
  controllers: [FavoritesController, SavedFilterController],
  providers: [FavoritesService],
})
export class FavoritesModule {}
```
把 `UserAuthModule`、`FavoritesModule` 加入 app.module imports。
- [ ] **Step 6: 验证**：`npx tsc --noEmit -p tsconfig.json` → 0 errors
- [ ] **Step 7: Commit**：`git add -A; git commit -m "feat(server): user auth, favorites, saved filters, admin users"`

---

## Phase C：抓取系统

### Task 9: 抓取基础设施（HTTP 客户端 + 熔断器 + 适配器接口）

**Files:** Create `src/scraper/http.ts`、`circuit-breaker.ts`、`circuit-breaker.test.ts`、`source-adapter.ts`

- [ ] **Step 1: 受限 HTTP 客户端** `http.ts`（随机延迟 + 指数退避重试 + 超时）：
```ts
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function fetchWithBackoff(
  url: string,
  opts: { headers?: Record<string, string>; retries?: number; minDelayMs?: number; maxDelayMs?: number } = {},
): Promise<Response> {
  const retries = opts.retries ?? 2
  const minDelay = opts.minDelayMs ?? 800
  const maxDelay = opts.maxDelayMs ?? 2400
  let lastErr: Error | undefined
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(2 ** attempt * 1000)
    await sleep(minDelay + Math.random() * (maxDelay - minDelay))
    try {
      const res = await fetch(url, { headers: opts.headers, signal: AbortSignal.timeout(20000) })
      if (res.ok) return res
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status}`)
        continue
      }
      return res // 4xx 不重试
    } catch (e) {
      lastErr = e as Error
    }
  }
  throw lastErr ?? new Error('fetch failed')
}
```

- [ ] **Step 2: 熔断器 + 测试** `circuit-breaker.ts`：
```ts
import { CIRCUIT_COOLDOWN_MIN, CIRCUIT_FAILURE_THRESHOLD } from '@trendpick/shared'

export type CircuitState = 'closed' | 'open' | 'half-open'

export class CircuitBreaker {
  private failures = 0
  private openedAt: number | null = null
  private state: CircuitState = 'closed'

  constructor(
    private readonly threshold: number = CIRCUIT_FAILURE_THRESHOLD,
    private readonly cooldownMs: number = CIRCUIT_COOLDOWN_MIN * 60 * 1000,
  ) {}

  get currentState(): CircuitState {
    return this.state
  }

  get failureCount(): number {
    return this.failures
  }

  canAttempt(now = Date.now()): boolean {
    if (this.state === 'closed') return true
    if (this.state === 'open') {
      if (now - (this.openedAt ?? 0) >= this.cooldownMs) {
        this.state = 'half-open'
        return true
      }
      return false
    }
    return true // half-open 放行试探
  }

  recordSuccess() {
    this.failures = 0
    this.state = 'closed'
    this.openedAt = null
  }

  recordFailure(now = Date.now()): CircuitState {
    this.failures++
    if (this.state === 'half-open' || this.failures >= this.threshold) {
      this.state = 'open'
      this.openedAt = now
    }
    return this.state
  }
}
```

`circuit-breaker.test.ts`：
```ts
import { describe, expect, it } from 'vitest'
import { CircuitBreaker } from './circuit-breaker'

describe('CircuitBreaker', () => {
  it('opens after threshold failures', () => {
    const b = new CircuitBreaker(3, 1000)
    b.recordFailure()
    b.recordFailure()
    b.recordFailure()
    expect(b.currentState).toBe('open')
    expect(b.canAttempt()).toBe(false)
  })

  it('half-opens after cooldown', () => {
    const b = new CircuitBreaker(1, 100)
    b.recordFailure(0)
    expect(b.canAttempt(2000)).toBe(true)
    expect(b.currentState).toBe('half-open')
  })

  it('success closes and resets', () => {
    const b = new CircuitBreaker(2, 100)
    b.recordFailure()
    b.recordFailure()
    b.recordSuccess()
    expect(b.currentState).toBe('closed')
    expect(b.failureCount).toBe(0)
  })
})
```
运行 `pnpm vitest run src/scraper/circuit-breaker.test.ts` → 3 passed

- [ ] **Step 3: 适配器接口** `source-adapter.ts`：
```ts
import { RawProduct } from '@trendpick/shared'

export interface SourceFetchConfig {
  countries: string[]
  categories: string[]
}

export interface SourceAdapter {
  readonly id: string
  readonly name: string
  fetch(config: SourceFetchConfig): Promise<RawProduct[]>
}
```
- [ ] **Step 4: Commit**：`git add -A; git commit -m "feat(scraper): rate-limited http client and circuit breaker"`

### Task 10: TikTok Creative Center 适配器

**Files:** Create `src/scraper/adapters/tiktok-top.adapter.ts`、`__fixtures__/tiktok-top.json`、`tiktok-top.adapter.test.ts`

- [ ] **Step 1: fixture** `__fixtures__/tiktok-top.json`：
```json
{
  "status_code": 0,
  "data": {
    "list": [
      {
        "product_id": "7291234567890123456",
        "product_name": "Mini Portable Blender",
        "sales_price": 29.99,
        "image_url": "https://example.com/img1.jpg",
        "category_name": "Kitchen Appliances",
        "purchase_link": "https://www.tiktok.com/shop/product/7291234567890123456",
        "gross_sales_growth_rate": 312.5,
        "impression": 4500000,
        "ctr": 4.2,
        "conversion_rate": 2.8,
        "ad_count": 1200
      },
      {
        "product_id": "7298765432109876543",
        "product_name": "LED Strip Lights 5M",
        "sales_price": 12.5,
        "image_url": "https://example.com/img2.jpg",
        "category_name": "Home & Garden",
        "purchase_link": "https://www.tiktok.com/shop/product/7298765432109876543",
        "gross_sales_growth_rate": 87.0,
        "impression": 2100000,
        "ctr": 3.1,
        "conversion_rate": 1.9,
        "ad_count": 640
      }
    ]
  }
}
```

- [ ] **Step 2: 适配器** `tiktok-top.adapter.ts`（纯解析函数 + 类，测试用纯函数）：
```ts
import { RawProduct } from '@trendpick/shared'
import { SourceAdapter, SourceFetchConfig } from '../source-adapter'
import { fetchWithBackoff } from '../http'

const API = 'https://ads.tiktok.com/creative_radar_api/v1/top_products/v5/list'
const HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  Referer: 'https://ads.tiktok.com/business/creativecenter/topproducts/pc/en',
  Accept: 'application/json',
}

interface TtItem {
  product_id: string
  product_name: string
  sales_price?: number
  image_url?: string
  category_name?: string
  purchase_link?: string
  gross_sales_growth_rate?: number
  impression?: number
  ctr?: number
  conversion_rate?: number
  ad_count?: number
}

export function toRawTikTok(it: TtItem, country: string, rank: number): RawProduct {
  return {
    sourceId: 'tiktok-top',
    platform: 'tiktok',
    externalId: it.product_id,
    title: it.product_name,
    url: it.purchase_link ?? `https://www.tiktok.com/shop/product/${it.product_id}`,
    imageUrl: it.image_url ?? '',
    price: typeof it.sales_price === 'number' ? it.sales_price : null,
    currency: 'USD',
    country,
    category: it.category_name || 'General',
    rank,
    growthPct: typeof it.gross_sales_growth_rate === 'number' ? it.gross_sales_growth_rate : null,
    window: '7d',
    metrics: {
      impressions: it.impression ?? 0,
      ctr: it.ctr ?? 0,
      conversionRate: it.conversion_rate ?? 0,
      adCount: it.ad_count ?? 0,
    },
  }
}

export function parseTikTokList(json: unknown, country: string): RawProduct[] {
  const list = (json as { data?: { list?: unknown[] } })?.data?.list ?? []
  return list
    .filter((x) => (x as TtItem)?.product_id && (x as TtItem)?.product_name)
    .map((x, i) => toRawTikTok(x as TtItem, country, i + 1))
}

export class TikTokTopAdapter implements SourceAdapter {
  readonly id = 'tiktok-top'
  readonly name = 'TikTok Creative Center Top Products'

  async fetch(config: SourceFetchConfig): Promise<RawProduct[]> {
    const out: RawProduct[] = []
    const countries = config.countries.length ? config.countries : ['US']
    for (const country of countries) {
      const rankBase = out.length
      const items = await this.fetchCountry(country)
      items.forEach((it, i) => out.push(toRawTikTok(it, country, rankBase + i + 1)))
    }
    return out
  }

  private async fetchCountry(country: string): Promise<TtItem[]> {
    const url = `${API}?period=7&country=${encodeURIComponent(country)}&industry=ALL&page=1&limit=20&order_by=gmv`
    const res = await fetchWithBackoff(url, { headers: HEADERS })
    if (!res.ok) throw new Error(`tiktok-top HTTP ${res.status}`)
    const json = (await res.json()) as unknown
    const list = (json as { data?: { list?: unknown[] } })?.data?.list ?? []
    return list.filter((x) => (x as TtItem)?.product_id && (x as TtItem)?.product_name) as TtItem[]
  }
}
```

- [ ] **Step 3: 测试** `tiktok-top.adapter.test.ts`：
```ts
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseTikTokList } from './tiktok-top.adapter'

describe('parseTikTokList', () => {
  const json = JSON.parse(readFileSync(join(__dirname, '__fixtures__', 'tiktok-top.json'), 'utf8'))

  it('normalizes items with rank and metrics', () => {
    const raws = parseTikTokList(json, 'US')
    expect(raws).toHaveLength(2)
    expect(raws[0]).toMatchObject({
      platform: 'tiktok',
      externalId: '7291234567890123456',
      country: 'US',
      rank: 1,
      growthPct: 312.5,
      price: 29.99,
    })
    expect(raws[1].rank).toBe(2)
  })

  it('drops malformed entries', () => {
    expect(parseTikTokList({ data: { list: [{ product_id: '1' }, null] } }, 'US')).toHaveLength(0)
  })
})
```
运行 → 2 passed
- [ ] **Step 4: Commit**：`git add -A; git commit -m "feat(scraper): tiktok creative center adapter"`

### Task 11: Amazon 适配器（Movers & Shakers + Best Sellers）

**Files:** Create `src/scraper/adapters/amazon.adapter.ts`、`__fixtures__/amazon-movers.html`、`amazon.adapter.test.ts`

- [ ] **Step 1: fixture** `__fixtures__/amazon-movers.html`：
```html
<html><body>
<div id="gridItemRoot">
  <div class="zg-grid-general-faceout">
    <span class="zg-bdg-text">#1</span>
    <span class="zg-bdg-48h-movers-shakers">Up 250%</span>
    <a class="a-link-normal" href="/product/dp/B08N5WRWNW">
      <img src="https://example.com/p1.jpg" />
      <span>Portable Blender for Shakes and Smoothies</span>
    </a>
    <span class="p13n-sc-price">$24.99</span>
  </div>
  <div class="zg-grid-general-faceout">
    <span class="zg-bdg-text">#2</span>
    <span class="zg-bdg-48h-movers-shakers">Up 88%</span>
    <a class="a-link-normal" href="/product/dp/B07FJ8GM8C">
      <img src="https://example.com/p2.jpg" />
      <span>LED Strip Lights 16.4ft</span>
    </a>
    <span class="p13n-sc-price">$12.99</span>
  </div>
</div>
</body></html>
```

- [ ] **Step 2: 适配器** `amazon.adapter.ts`（多选择器回退防页面改版）：
```ts
import * as cheerio from 'cheerio'
import { RawProduct } from '@trendpick/shared'
import { SourceAdapter, SourceFetchConfig } from '../source-adapter'
import { fetchWithBackoff } from '../http'

const HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
}

const ITEM_SELECTORS = ['.zg-grid-general-faceout', 'div[data-testid="list-item"]', '.p13n-sc-uncoverable-faceout']
const TITLE_SELECTORS = [
  '._cDEzb_p13n-sc-css-line-clamp-3_g3dy1',
  '.p13n-sc-truncate-fallback',
  'a.a-link-normal span',
  'a.a-link-normal',
]
const PRICE_SELECTORS = ['.p13n-sc-price', '._cDEzb_p13n-sc-price_2m-b9G', '.a-price .a-offscreen']

export function parseAmazonHtml(html: string, sourceId: string, category: string): RawProduct[] {
  const $ = cheerio.load(html)
  let $items = $()
  for (const sel of ITEM_SELECTORS) {
    $items = $(sel)
    if ($items.length) break
  }
  const raws: RawProduct[] = []
  $items.each((i, el) => {
    const $el = $(el)
    const rank = parseInt($el.find('.zg-bdg-text').first().text().replace('#', ''), 10) || i + 1
    let title = ''
    for (const sel of TITLE_SELECTORS) {
      title = $el.find(sel).first().text().trim()
      if (title) break
    }
    const href = $el.find('a.a-link-normal').first().attr('href') ?? ''
    const url = href.startsWith('http') ? href : `https://www.amazon.com${href}`
    const imageUrl = $el.find('img').first().attr('src') ?? ''
    let priceText = ''
    for (const sel of PRICE_SELECTORS) {
      priceText = $el.find(sel).first().text().trim()
      if (priceText) break
    }
    const price = priceText ? parseFloat(priceText.replace(/[^0-9.]/g, '')) || null : null
    const growthMatch = $el.text().match(/up\s+(\d+)%/i)
    const asin = url.match(/\/(?:dp|product)\/([A-Z0-9]{10})/)?.[1] ?? `noid-${sourceId}-${rank}`
    if (!title) return
    raws.push({
      sourceId,
      platform: 'amazon',
      externalId: asin,
      title,
      url,
      imageUrl,
      price,
      currency: 'USD',
      country: 'US',
      category,
      rank,
      growthPct: growthMatch ? Number(growthMatch[1]) : null,
      window: '7d',
      metrics: { growthText: growthMatch?.[1] ?? '', priceText },
    })
  })
  return raws
}

export class AmazonMoversAdapter implements SourceAdapter {
  readonly id = 'amazon-movers'
  readonly name = 'Amazon Movers & Shakers'

  async fetch(config: SourceFetchConfig): Promise<RawProduct[]> {
    return this.fetchList('https://www.amazon.com/gp/movers-and-shakers', config)
  }

  protected async fetchList(baseUrl: string, config: SourceFetchConfig): Promise<RawProduct[]> {
    const out: RawProduct[] = []
    const cats = config.categories.length ? config.categories : ['all']
    for (const cat of cats) {
      const path = cat === 'all' ? '' : `/${encodeURIComponent(cat)}`
      const res = await fetchWithBackoff(`${baseUrl}${path}`, { headers: HEADERS })
      if (!res.ok) throw new Error(`${this.id} HTTP ${res.status}`)
      out.push(...parseAmazonHtml(await res.text(), this.id, cat === 'all' ? 'General' : cat))
    }
    return out
  }
}

export class AmazonBestAdapter extends AmazonMoversAdapter {
  readonly id = 'amazon-best'
  readonly name = 'Amazon Best Sellers'

  async fetch(config: SourceFetchConfig): Promise<RawProduct[]> {
    return this.fetchList('https://www.amazon.com/gp/bestsellers', config)
  }
}
```
> 注意：子类覆盖 `id` 字段时，`fetchList` 内 `this.id` 取子类值（TS readonly 属性覆盖合法）。

- [ ] **Step 3: 测试** `amazon.adapter.test.ts`：
```ts
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAmazonHtml } from './amazon.adapter'

const html = readFileSync(join(__dirname, '__fixtures__', 'amazon-movers.html'), 'utf8')

describe('parseAmazonHtml', () => {
  it('extracts rank, asin, title, price, growth', () => {
    const raws = parseAmazonHtml(html, 'amazon-movers', 'Kitchen')
    expect(raws).toHaveLength(2)
    expect(raws[0]).toMatchObject({
      externalId: 'B08N5WRWNW',
      title: 'Portable Blender for Shakes and Smoothies',
      price: 24.99,
      growthPct: 250,
      rank: 1,
    })
    expect(raws[1]).toMatchObject({ externalId: 'B07FJ8GM8C', growthPct: 88, price: 12.99 })
  })

  it('handles items missing price', () => {
    const raws = parseAmazonHtml(
      '<div class="zg-grid-general-faceout"><a class="a-link-normal" href="/dp/B08XYZ0001"><span>Thing</span></a></div>',
      'amazon-best',
      'X',
    )
    expect(raws[0].price).toBeNull()
    expect(raws[0].rank).toBe(1)
    expect(raws[0].externalId).toBe('B08XYZ0001')
  })
})
```
运行 → 2 passed
- [ ] **Step 4: Commit**：`git add -A; git commit -m "feat(scraper): amazon movers and best sellers adapters"`

### Task 12: 抓取入库管线（upsert/快照/重算热度/清理）

**Files:** Create `src/scraper/ingest.service.ts`、`ingest.service.test.ts`

- [ ] **Step 1: ingest 服务** `ingest.service.ts`：
```ts
import { Injectable, Logger } from '@nestjs/common'
import { computeScore, RawProduct } from '@trendpick/shared'
import { PrismaService } from '../prisma/prisma.service'
import { buildSlug } from '../products/slug'

@Injectable()
export class IngestService {
  private logger = new Logger(IngestService.name)
  constructor(private prisma: PrismaService) {}

  async ingest(raws: RawProduct[]): Promise<{ inserted: number; updated: number; total: number }> {
    let inserted = 0
    let updated = 0
    const maxRank = raws.reduce((m, r) => Math.max(m, r.rank), 1)
    const now = new Date()
    for (const raw of raws) {
      const existing = await this.prisma.product.findUnique({
        where: { platform_externalId: { platform: raw.platform, externalId: raw.externalId } },
      })
      const base = {
        platform: raw.platform,
        externalId: raw.externalId,
        slug: existing?.slug ?? buildSlug(raw.title, raw.platform, raw.externalId),
        title: raw.title,
        url: raw.url,
        imageUrl: raw.imageUrl,
        price: raw.price,
        currency: raw.currency,
        country: raw.country,
        category: raw.category,
        rank: raw.rank,
        growthPct: raw.growthPct,
        lastSeenAt: now,
      }
      const product = existing
        ? (updated++, await this.prisma.product.update({ where: { id: existing.id }, data: base }))
        : (inserted++, await this.prisma.product.create({ data: { ...base, firstSeenAt: now, score: 0 } }))
      const seenDays7d = await this.countSeenDays(product.id)
      const score = computeScore({ rank: raw.rank, maxRank, growthPct: raw.growthPct, seenDays7d })
      await this.prisma.productSnapshot.create({
        data: {
          productId: product.id,
          sourceId: raw.sourceId,
          rank: raw.rank,
          growthPct: raw.growthPct,
          metrics: { ...raw.metrics, score },
        },
      })
      await this.prisma.product.update({ where: { id: product.id }, data: { score } })
    }
    this.logger.log(`ingest: ${raws.length} raw -> ${inserted} new / ${updated} updated`)
    return { inserted, updated, total: raws.length }
  }

  /** 近 7 天出现过的自然日数（0-7），衡量出现频率 */
  private async countSeenDays(productId: number): Promise<number> {
    const rows = await this.prisma.productSnapshot.findMany({
      where: { productId, capturedAt: { gte: new Date(Date.now() - 7 * 86400000) } },
      select: { capturedAt: true },
    })
    return new Set(rows.map((r) => r.capturedAt.toISOString().slice(0, 10))).size
  }

  /** 90 天滚动清理快照 + 超过 90 天未见且未置顶的商品 */
  async cleanup() {
    const cutoff = new Date(Date.now() - 90 * 86400000)
    const delSnaps = await this.prisma.productSnapshot.deleteMany({ where: { capturedAt: { lt: cutoff } } })
    const delProducts = await this.prisma.product.deleteMany({ where: { lastSeenAt: { lt: cutoff }, pinned: false } })
    this.logger.log(`cleanup: ${delSnaps.count} snapshots, ${delProducts.count} stale products`)
    return { snapshots: delSnaps.count, products: delProducts.count }
  }
}
```

- [ ] **Step 2: 测试** `ingest.service.test.ts`（mock prisma）：
```ts
import { describe, expect, it, vi } from 'vitest'
import { RawProduct } from '@trendpick/shared'
import { IngestService } from './ingest.service'

function makeRaw(over: Partial<RawProduct> = {}): RawProduct {
  return {
    sourceId: 'tiktok-top',
    platform: 'tiktok',
    externalId: 'E1',
    title: 'Test Product',
    url: 'https://t.com/1',
    imageUrl: 'https://t.com/1.jpg',
    price: 19.9,
    currency: 'USD',
    country: 'US',
    category: 'Kitchen',
    rank: 1,
    growthPct: 100,
    window: '7d',
    metrics: {},
    ...over,
  }
}

function makePrisma() {
  const store: any[] = []
  const snapStore: any[] = []
  return {
    store,
    snapStore,
    product: {
      findUnique: vi.fn(({ where: { platform_externalId: key } }: any) =>
        store.find((p) => p.platform === key.platform && p.externalId === key.externalId) ?? null,
      ),
      create: vi.fn(async ({ data }: any) => {
        const p = { id: store.length + 1, ...data }
        store.push(p)
        return p
      }),
      update: vi.fn(async ({ where: { id }, data }: any) => {
        const p = store.find((x) => x.id === id)
        Object.assign(p, data)
        return p
      }),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    productSnapshot: {
      create: vi.fn(async ({ data }: any) => {
        const s = { id: snapStore.length + 1, ...data }
        snapStore.push(s)
        return s
      }),
      findMany: vi.fn(async () => [{ capturedAt: new Date() }]),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
  } as any
}

describe('IngestService.ingest', () => {
  it('creates new product with snapshot and score', async () => {
    const prisma = makePrisma()
    const svc = new IngestService(prisma)
    const r = await svc.ingest([makeRaw()])
    expect(r.inserted).toBe(1)
    expect(prisma.productSnapshot.create).toHaveBeenCalled()
    expect(prisma.store[0].score).toBeGreaterThan(0)
  })

  it('updates existing product instead of duplicating', async () => {
    const prisma = makePrisma()
    const svc = new IngestService(prisma)
    await svc.ingest([makeRaw({ rank: 1 })])
    await svc.ingest([makeRaw({ rank: 3, growthPct: 50 })])
    expect(prisma.store).toHaveLength(1)
    expect(prisma.store[0].rank).toBe(3)
    expect(prisma.product.create).toHaveBeenCalledTimes(1)
  })
})
```
运行 → 2 passed
- [ ] **Step 3: Commit**：`git add -A; git commit -m "feat(scraper): ingest pipeline with snapshots and score recompute"`

### Task 13: BullMQ 调度运行时（tick/scrape/cleanup）

**Files:** Create `src/scraper/adapters/registry.ts`、`scraper.runtime.ts`、`scraper.controller.ts`、`scraper.module.ts`

- [ ] **Step 1: 适配器注册表** `adapters/registry.ts`：
```ts
import { SourceAdapter } from '../source-adapter'
import { TikTokTopAdapter } from './tiktok-top.adapter'
import { AmazonBestAdapter, AmazonMoversAdapter } from './amazon.adapter'

export const ADAPTERS: Record<string, SourceAdapter> = {
  'tiktok-top': new TikTokTopAdapter(),
  'amazon-movers': new AmazonMoversAdapter(),
  'amazon-best': new AmazonBestAdapter(),
}
```

- [ ] **Step 2: 调度运行时** `scraper.runtime.ts`（worker/all 角色激活；分钟 tick 派发到期源；熔断编排；手动触发）：
```ts
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Queue, Worker } from 'bullmq'
import { PrismaService } from '../prisma/prisma.service'
import { env } from '../env'
import { IngestService } from './ingest.service'
import { CircuitBreaker } from './circuit-breaker'
import { ADAPTERS } from './adapters/registry'

const TICK_QUEUE = 'trendpick:tick'
const SCRAPE_QUEUE = 'trendpick:scrape'

@Injectable()
export class ScraperRuntime implements OnModuleInit, OnModuleDestroy {
  private logger = new Logger(ScraperRuntime.name)
  private tickQueue?: Queue
  private scrapeQueue?: Queue
  private tickWorker?: Worker
  private scrapeWorker?: Worker
  private breakers = new Map<string, CircuitBreaker>()

  constructor(
    private prisma: PrismaService,
    private ingest: IngestService,
  ) {}

  async onModuleInit() {
    if (env.ROLE === 'api') return // api 角色不起 worker（避免端口实例外重复抓取）
    const connection = { url: env.REDIS_URL }
    this.tickQueue = new Queue(TICK_QUEUE, { connection })
    this.scrapeQueue = new Queue(SCRAPE_QUEUE, { connection })
    await this.tickQueue.obliterate({ force: true }).catch(() => undefined)
    await this.tickQueue.add('tick', {}, { repeat: { every: 60_000 }, jobId: 'tick-60s' })
    await this.tickQueue.add('cleanup', {}, { repeat: { pattern: '0 3 * * *' }, jobId: 'cleanup-daily' })

    this.tickWorker = new Worker(
      TICK_QUEUE,
      async (job) => {
        if (job.name === 'cleanup') return this.ingest.cleanup()
        return this.dispatchDueSources()
      },
      { connection, concurrency: 1 },
    )
    this.scrapeWorker = new Worker(
      SCRAPE_QUEUE,
      async (job) => this.scrape(job.data.sourceId as string),
      { connection, concurrency: 1 },
    )
    this.logger.log(`scraper runtime active (role=${env.ROLE})`)
  }

  async onModuleDestroy() {
    await this.scrapeWorker?.close()
    await this.tickWorker?.close()
    await this.scrapeQueue?.close()
    await this.tickQueue?.close()
  }

  private breakerFor(sourceId: string): CircuitBreaker {
    let b = this.breakers.get(sourceId)
    if (!b) {
      b = new CircuitBreaker()
      this.breakers.set(sourceId, b)
    }
    return b
  }

  /** 每分钟检查各源是否到期，派发抓取任务（熔断判断） */
  private async dispatchDueSources() {
    const sources = await this.prisma.sourceConfig.findMany({ where: { enabled: true } })
    for (const s of sources) {
      const health = await this.prisma.sourceHealth.findUnique({ where: { sourceId: s.id } })
      const breaker = this.breakerFor(s.id)
      const lastRun = health?.lastRunAt?.getTime() ?? 0
      const due = Date.now() - lastRun >= s.intervalMin * 60_000
      if (due && breaker.canAttempt()) {
        await this.prisma.sourceHealth.update({ where: { sourceId: s.id }, data: { lastRunAt: new Date() } })
        await this.scrapeQueue?.add(
          'scrape',
          { sourceId: s.id },
          { jobId: `scrape:${s.id}:${Math.floor(Date.now() / 60000)}`, removeOnComplete: 100, removeOnFail: 100 },
        )
      }
    }
  }

  async scrape(sourceId: string) {
    const adapter = ADAPTERS[sourceId]
    const config = await this.prisma.sourceConfig.findUnique({ where: { id: sourceId } })
    if (!adapter || !config || !config.enabled) return { skipped: true }
    const breaker = this.breakerFor(sourceId)
    try {
      const raws = await adapter.fetch({
        countries: config.countries.split(',').filter(Boolean),
        categories: config.categories.split(',').filter(Boolean),
      })
      const r = await this.ingest.ingest(raws)
      breaker.recordSuccess()
      await this.prisma.sourceHealth.update({
        where: { sourceId },
        data: { status: 'healthy', consecutiveFailures: 0, lastSuccessAt: new Date(), lastError: null },
      })
      return r
    } catch (e) {
      const state = breaker.recordFailure()
      const msg = (e as Error).message.slice(0, 500)
      await this.prisma.sourceHealth
        .update({
          where: { sourceId },
          data: {
            status: state === 'open' ? 'circuit_open' : 'failing',
            consecutiveFailures: breaker.failureCount,
            lastFailureAt: new Date(),
            lastError: msg,
          },
        })
        .catch(() => undefined)
      this.logger.warn(`scrape ${sourceId} failed: ${msg} (breaker=${state})`)
      throw e
    }
  }
}
```

- [ ] **Step 3: 手动触发接口 + 模块**

`scraper.controller.ts`：
```ts
import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { IngestService } from './ingest.service'
import { ScraperRuntime } from './scraper.runtime'

@UseGuards(AdminGuard)
@Controller('admin/scrape')
export class ScraperController {
  constructor(
    private runtime: ScraperRuntime,
    private ingest: IngestService,
  ) {}

  @Post('sources')
  run(@Body() b: { sourceId: string }) {
    return this.runtime.scrape(b.sourceId)
  }

  @Post('cleanup')
  cleanup() {
    return this.ingest.cleanup()
  }
}
```

`scraper.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { ScraperController } from './scraper.controller'
import { IngestService } from './ingest.service'
import { ScraperRuntime } from './scraper.runtime'

@Module({
  controllers: [ScraperController],
  providers: [IngestService, ScraperRuntime],
  exports: [IngestService, ScraperRuntime],
})
export class ScraperModule {}
```
把 `ScraperModule` 加入 app.module imports。
- [ ] **Step 4: 验证**：`npx tsc --noEmit -p tsconfig.json` → 0 errors
- [ ] **Step 5: Commit**：`git add -A; git commit -m "feat(scraper): bullmq scheduling with circuit breaker orchestration"`

### Task 14: 在线更新系统

**Files:** Create `src/update/update.module.ts`、`update.controller.ts`、`update.service.ts`、`update.status.ts`、`src/update-runner.ts`、`src/products/products-admin.controller.ts`（顺带补商品管理 API）

- [ ] **Step 0: 商品管理 API**（置顶/隐藏/手动刷新/详情快照）`src/products/products-admin.controller.ts`：
```ts
import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { PrismaService } from '../prisma/prisma.service'

@UseGuards(AdminGuard)
@Controller('admin/products')
export class ProductsAdminController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async list(@Body() q: { search?: string; platform?: string; status?: string; page?: number }) {
    const page = Math.max(1, q.page ?? 1)
    const where: Record<string, unknown> = {}
    if (q.search) where.title = { contains: q.search }
    if (q.platform) where.platform = q.platform
    if (q.status === 'hidden') where.hidden = true
    if (q.status === 'normal') where.hidden = false
    if (q.status === 'pinned') where.pinned = true
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, orderBy: { score: 'desc' }, skip: (page - 1) * 20, take: 20 }),
      this.prisma.product.count({ where }),
    ])
    return { items, total, page, pageSize: 20 }
  }

  @Put(':id/flags')
  async flags(@Param('id') id: number, @Body() b: { pinned?: boolean; hidden?: boolean }) {
    return this.prisma.product.update({ where: { id }, data: { pinned: b.pinned ?? undefined, hidden: b.hidden ?? undefined } })
  }

  @Get(':id')
  detail(@Param('id') id: number) {
    return this.prisma.product.findUnique({
      where: { id },
      include: { snapshots: { orderBy: { capturedAt: 'desc' }, take: 50 } },
    })
  }
}
```
> 修正：list 的查询参数用 `@Query()` 而非 `@Body()`。加入 ProductsModule controllers。

- [ ] **Step 1: 状态文件协议** `update.status.ts`（updater 写、api 读，共享卷）：
```ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

export interface UpdateStatus {
  status: 'idle' | 'running' | 'success' | 'failed' | 'rolled_back'
  step: string // pull | backup | restart | verify
  fromVersion: string
  toVersion: string
  message: string
  updatedAt: string
}

export const STATUS_FILE = process.env.UPDATE_STATUS_FILE ?? '/var/lib/trendpick/update-status.json'

export function readStatus(): UpdateStatus | null {
  try {
    if (!existsSync(STATUS_FILE)) return null
    return JSON.parse(readFileSync(STATUS_FILE, 'utf8')) as UpdateStatus
  } catch {
    return null
  }
}

export function writeStatus(s: Omit<UpdateStatus, 'updatedAt'>): void {
  writeFileSync(STATUS_FILE, JSON.stringify({ ...s, updatedAt: new Date().toISOString() }, null, 2))
}
```

- [ ] **Step 2: updater 独立脚本** `src/update-runner.ts`（ROLE=updater 时 entrypoint 调用；docker compose 命令串行；失败回滚）：
```ts
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { writeStatus } from './update/update.status'

const APP_DIR = process.env.APP_DIR ?? '/opt/trendpick'
const TO_VERSION = process.env.TARGET_VERSION ?? ''

function sh(cmd: string): string {
  return execSync(cmd, { cwd: APP_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).toString()
}

function compose(args: string): string {
  return sh(`docker compose ${args} 2>&1 || docker-compose ${args} 2>&1`)
}

function readEnvTag(): string {
  const env = readFileSync(join(APP_DIR, '.env'), 'utf8')
  return env.match(/^TAG=(.*)$/m)?.[1]?.trim() ?? 'latest'
}

function writeEnvTag(tag: string) {
  const envPath = join(APP_DIR, '.env')
  const env = readFileSync(envPath, 'utf8')
  writeFileSync(envPath, env.replace(/^TAG=.*$/m, `TAG=${tag}`))
}

async function verify() {
  const base = process.env.HEALTH_URL ?? 'http://server:4000/api/health'
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(base, { signal: AbortSignal.timeout(3000) })
      if (res.ok) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 5000))
  }
  throw new Error('health check timeout after 5 minutes')
}

async function main() {
  const from = readEnvTag()
  writeStatus({ status: 'running', step: 'pull', fromVersion: from, toVersion: TO_VERSION, message: `Pulling images ${TO_VERSION}` })
  try {
    compose('pull server')

    writeStatus({ status: 'running', step: 'backup', fromVersion: from, toVersion: TO_VERSION, message: 'Backing up database' })
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)
    sh(`mkdir -p ${APP_DIR}/backups`)
    sh(
      `docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > ${APP_DIR}/backups/pre-update-${stamp}.sql`,
    )

    writeEnvTag(TO_VERSION)
    writeStatus({ status: 'running', step: 'restart', fromVersion: from, toVersion: TO_VERSION, message: 'Recreating services' })
    compose('up -d server worker web admin')

    writeStatus({ status: 'running', step: 'verify', fromVersion: from, toVersion: TO_VERSION, message: 'Verifying health' })
    await verify()
    writeStatus({ status: 'success', step: 'verify', fromVersion: from, toVersion: TO_VERSION, message: `Updated to ${TO_VERSION}` })
  } catch (e) {
    const msg = (e as Error).message?.slice(0, 800) ?? 'unknown error'
    try {
      writeEnvTag(from)
      compose('up -d server worker web admin')
      writeStatus({
        status: 'rolled_back',
        step: 'verify',
        fromVersion: from,
        toVersion: TO_VERSION,
        message: `Update failed, rolled back to ${from}: ${msg}`,
      })
    } catch (rollbackErr) {
      writeStatus({
        status: 'failed',
        step: 'verify',
        fromVersion: from,
        toVersion: TO_VERSION,
        message: `Update and rollback failed: ${msg} / ${(rollbackErr as Error).message}`,
      })
    }
  }
}

main()
```
> 编译目标：tsconfig include 已含 src；update-runner.ts 不依赖 Nest 运行时（仅 update.status + node 内建）。

- [ ] **Step 3: API** `update.service.ts` + `update.controller.ts`：
```ts
import { Injectable } from '@nestjs/common'
import { env } from '../env'
import { PrismaService } from '../prisma/prisma.service'
import { readStatus } from './update.status'

@Injectable()
export class UpdateService {
  constructor(private prisma: PrismaService) {}

  async check() {
    const latest = await this.latestRelease()
    return {
      current: env.APP_VERSION,
      latest: latest?.tag_name ?? null,
      updateAvailable: !!latest && latest.tag_name !== env.APP_VERSION,
      notes: (latest?.body ?? '').slice(0, 4000),
      url: latest?.html_url ?? null,
    }
  }

  private async latestRelease() {
    try {
      const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/releases/latest`, {
        headers: { 'User-Agent': 'trendpick-updater', Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(10000),
      })
      if (!res.ok) return null
      return (await res.json()) as { tag_name: string; body: string; html_url: string }
    } catch {
      return null
    }
  }

  status() {
    return { file: readStatus(), db: this.prisma.updateLog.findFirst({ orderBy: { startedAt: 'desc' } }) }
  }

  history() {
    return this.prisma.updateLog.findMany({ orderBy: { startedAt: 'desc' }, take: 20 })
  }
}
```

`update.controller.ts`：
```ts
import { Body, Controller, Get, HttpException, HttpStatus, Post, UseGuards } from '@nestjs/common'
import { execSync } from 'node:child_process'
import { AdminGuard } from '../admin-auth/admin.guard'
import { env } from '../env'
import { PrismaService } from '../prisma/prisma.service'
import { readStatus } from './update.status'
import { UpdateService } from './update.service'

@UseGuards(AdminGuard)
@Controller('admin/update')
export class UpdateController {
  constructor(
    private svc: UpdateService,
    private prisma: PrismaService,
  ) {}

  @Get('check')
  check() {
    return this.svc.check()
  }

  @Get('status')
  status() {
    return this.svc.status()
  }

  @Get('history')
  history() {
    return this.svc.history()
  }

  @Post('execute')
  async execute(@Body() b: { version?: string }) {
    if (readStatus()?.status === 'running') {
      throw new HttpException('Update already in progress', HttpStatus.FORBIDDEN)
    }
    const check = await this.svc.check()
    const to = b.version || check.latest || ''
    if (!to || to === check.current) throw new HttpException('No target version', HttpStatus.BAD_REQUEST)
    await this.prisma.updateLog.create({ data: { fromVersion: check.current, toVersion: to, status: 'running' } })
    const appDir = env.APP_DIR
    execSync(`docker compose --profile update run -d --name trendpick-updater -e TARGET_VERSION=${to} updater`, {
      cwd: appDir,
      stdio: 'ignore',
    })
    return { ok: true, toVersion: to }
  }
}
```

`update.module.ts`：
```ts
import { Module } from '@nestjs/common'
import { UpdateController } from './update.controller'
import { UpdateService } from './update.service'

@Module({
  controllers: [UpdateController],
  providers: [UpdateService],
})
export class UpdateModule {}
```
把 `UpdateModule` 加入 app.module imports。
- [ ] **Step 4: 验证**：`npx tsc --noEmit -p tsconfig.json` → 0 errors
- [ ] **Step 5: Commit**：`git add -A; git commit -m "feat(server): online update system with rollback"`

### Task 15: server 全量收口

- [ ] **Step 1:** app.module 确认含全部 9 个模块（Prisma、AdminAuth、Products、Sources、Settings、UserAuth、Favorites、Update、Scraper）+ HealthController
- [ ] **Step 2:** `pnpm vitest run` → 全绿（shared 4 + admin-auth 3 + slug 2 + circuit 3 + tiktok 2 + amazon 2 + ingest 2 = 18 tests）
- [ ] **Step 3:** `npx tsc --noEmit -p tsconfig.json` → 0 errors；`pnpm build` 成功
- [ ] **Step 4: Commit**：`git add -A; git commit -m "feat(server): wire all modules"`

## Phase D：Next.js 前台

> API 契约（来自 Phase B/C）：`GET /api/products?platform&country&category&window&sort&page` → `{items,total,page,pageSize,lastSyncAt}`；`GET /api/products/[slug]` → `{...item,url,metrics,snapshots[],related[]}`；`GET /api/meta` → `{platforms[],countries[],categories[],lastSyncAt}`；`POST /api/auth/register|login` → `{token}`；`GET /api/auth/me`；`GET/POST/DELETE /api/favorites`；`GET/POST/DELETE /api/auth/filters`（保存的筛选器）。Item 字段：`id,slug,title,price,growthPct,platform,country,category,imageUrl,rank,score,isNew,firstSeenAt`。

### Task 16: web 应用骨架（i18n / 字体 / tokens / 代理）

**Files:** Create `apps/web/package.json`、`next.config.mjs`、`tsconfig.json`、`tailwind.config.ts`、`postcss.config.mjs`、`src/middleware.ts`、`src/i18n/{routing.ts,request.ts,navigation.ts}`、`src/messages/{en.json,zh.json}`、`src/app/{layout.tsx,globals.css}`、`src/lib/{api.ts,format.ts}`、`src/lib/format.test.ts`

- [ ] **Step 1: package.json**

```json
{
  "name": "@trendpick/web",
  "private": true,
  "scripts": { "dev": "next dev -p 3000", "build": "next build", "start": "next start -p 3000", "test": "vitest run", "lint": "next lint" },
  "dependencies": {
    "next": "14.2.15",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "next-intl": "3.20.0",
    "lucide-react": "0.427.0",
    "@trendpick/shared": "workspace:*"
  },
  "devDependencies": {
    "typescript": "5.5.4",
    "@types/node": "20.14.0",
    "@types/react": "18.3.3",
    "@types/react-dom": "18.3.0",
    "tailwindcss": "3.4.10",
    "postcss": "8.4.41",
    "autoprefixer": "10.4.20",
    "vitest": "2.0.5"
  }
}
```

- [ ] **Step 2: next.config.mjs**（API 代理消除 CORS、standalone 供 Docker、图片域名白名单）：

```js
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin()

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.media-amazon.com' },
      { protocol: 'https', hostname: 'm.media-amazon.com' },
      { protocol: 'https', hostname: '**.tiktokcdn.com' },
      { protocol: 'https', hostname: '**.tiktokcdn-us.com' },
      { protocol: 'https', hostname: 'images-na.ssl-images-amazon.com' },
    ],
  },
  async rewrites() {
    const api = process.env.API_PROXY_URL ?? 'http://localhost:4000'
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }]
  },
  async headers() {
    return [
      { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }] },
    ]
  },
}

export default withNextIntl(nextConfig)
```

- [ ] **Step 3: i18n**（默认 en、zh 前缀 `/zh`，`localePrefix: 'as-needed'` 利于 SEO）

`src/i18n/routing.ts`：
```ts
import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting({ locales: ['en', 'zh'], defaultLocale: 'en', localePrefix: 'as-needed' })
```

`src/i18n/navigation.ts`：
```ts
import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing'

export const { Link, redirect, usePathname, useRouter } = createNavigation(routing)
```

`src/i18n/request.ts`：
```ts
import { getRequestConfig } from 'next-intl/server'
import { routing } from './routing'

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale
  if (!locale || !routing.locales.includes(locale)) locale = routing.defaultLocale
  return { locale, messages: (await import(`../messages/${locale}.json`)).default }
})
```

`src/middleware.ts`：
```ts
import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'

export default createMiddleware(routing)
export const config = { matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'] }
```

`src/messages/en.json`（zh.json 同结构翻译）：
```json
{
  "nav": { "login": "Log in", "signup": "Sign up", "favorites": "Favorites", "account": "Account", "logout": "Log out", "language": "Language" },
  "home": {
    "title": "Trending Products",
    "dataAsOf": "Data as of {time}",
    "sourceDelayed": "{platform} source delayed, showing last synced data",
    "risers": "Top risers (24h)",
    "empty": "First sync in progress",
    "emptyHint": "New products appear within 15 minutes of installation",
    "loadMore": "Load more",
    "failed": "Failed to load",
    "retry": "Retry"
  },
  "product": { "new": "NEW", "score": "score", "viewSource": "View source", "related": "Related products", "history": "Rank & score history" },
  "filter": { "platform": "Platform", "country": "Country", "category": "Category", "window": "Time window", "all": "All", "filters": "Filters" },
  "auth": { "login": "Log in", "register": "Create account", "email": "Email", "password": "Password", "invalid": "Invalid credentials", "taken": "Email already registered" },
  "fav": { "title": "My favorites", "empty": "No favorites yet", "emptyHint": "Tap the star on any product to save it here", "loginRequired": "Log in to save favorites" },
  "footer": { "privacy": "Privacy", "terms": "Terms", "sitemap": "Sitemap" }
}
```

- [ ] **Step 4: tailwind + globals.css tokens**（严格映射设计文档 1.3/1.2 硬约束）

`tailwind.config.ts`：
```ts
import type { Config } from 'tailwindcss'

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1rem', screens: { '2xl': '1280px' } },
    extend: {
      colors: {
        background: 'var(--background)', foreground: 'var(--foreground)',
        primary: { DEFAULT: 'var(--primary)', foreground: 'var(--primary-foreground)' },
        muted: { DEFAULT: 'var(--muted)', foreground: 'var(--muted-foreground)' },
        border: 'var(--border)', accent: 'var(--accent)',
        destructive: 'var(--destructive)', warning: 'var(--warning)',
      },
      borderRadius: { DEFAULT: '6px' },
      fontFamily: { sans: ['var(--font-sans)'], mono: ['var(--font-mono)'] },
    },
  },
  plugins: [],
} satisfies Config
```

`src/app/globals.css`：
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --background: #FAFAF9;
  --foreground: #18181B;
  --primary: #18181B;
  --primary-foreground: #FAFAF9;
  --muted: #F4F4F5;
  --muted-foreground: #71717A;
  --border: #E4E4E7;
  --accent: #059669;
  --accent-strong: #047857;
  --accent-soft: #ECFDF5;
  --destructive: #DC2626;
  --warning: #D97706;
}

body { background: var(--background); color: var(--foreground); font-feature-settings: 'tnum'; }

/* 实时替换反馈：新入榜 150ms 淡入 + 单次亮度脉冲 */
@keyframes tp-enter { from { opacity: 0; } to { opacity: 1; } }
@keyframes tp-pulse { 0% { filter: brightness(1); } 40% { filter: brightness(1.06); } 100% { filter: brightness(1); } }
.tp-enter { animation: tp-enter 150ms ease-out, tp-pulse 600ms ease-out; }
```

- [ ] **Step 5: 根 layout + 字体**（next/font 自托管 subset latin；Instrument Sans + JetBrains Mono）

`src/app/layout.tsx`：
```tsx
import { Instrument_Sans, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const sans = Instrument_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-sans' })
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-mono' })

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
```

- [ ] **Step 6: lib**

`src/lib/api.ts`（server components 内网直连，不占公网带宽）：
```ts
const BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:4000'

export async function api<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export interface ProductItem {
  id: number
  slug: string
  title: string
  price: number | null
  growthPct: number | null
  platform: string
  country: string
  category: string | null
  imageUrl: string | null
  rank: number | null
  score: number
  isNew: boolean
  firstSeenAt: string
}
export interface ProductList {
  items: ProductItem[]
  total: number
  page: number
  pageSize: number
  lastSyncAt: string | null
}
```

`src/lib/format.ts` + 测试（纯函数，Vitest 2 例）：
```ts
export function fmtPrice(p: number | null | undefined, currency = 'USD'): string {
  if (p == null) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(p)
}

export function fmtGrowth(g: number | null | undefined): string {
  if (g == null) return '—'
  return `${g > 0 ? '+' : ''}${g.toFixed(0)}%`
}

export function fmtTimeAgo(iso: string | null | undefined, locale = 'en'): string {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.round(diff / 60000)
  if (m < 1) return locale === 'zh' ? '刚刚' : 'just now'
  if (m < 60) return locale === 'zh' ? `${m} 分钟前` : `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return locale === 'zh' ? `${h} 小时前` : `${h}h ago`
  return new Date(iso).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US')
}
```

- [ ] **Step 7: 验证 + Commit**：`pnpm --filter @trendpick/web dev` 首页可访问（404 也算通过，页面在 Task 18）；`pnpm --filter @trendpick/web test` → 2 passed；`git add apps/web; git commit -m "feat(web): app skeleton with i18n and design tokens"`

### Task 17: UI 基元 + 站点 Shell

**Files:** Create `src/components/ui/{button.tsx,badge.tsx,card.tsx,select.tsx,input.tsx,skeleton.tsx,segmented.tsx,dialog.tsx}`、`src/components/site/{header.tsx,footer.tsx,logo.tsx,lang-select.tsx}`、`src/app/[locale]/layout.tsx`

- [ ] **Step 1: 基元组件**（自建 shadcn 风格，无左侧描边、radius 6px、无 emoji）

`button.tsx`：variant `default`(近黑实底)/`outline`(1px 描边)/`ghost`/`link`；size `sm`(h8)/`default`(h9)/`lg`(h10)；className 拼 `inline-flex items-center gap-1.5 rounded-[6px] text-sm font-medium transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`。

`badge.tsx`：variant `default`(muted 底 zinc 字)/`success`(accent-soft 底 + accent-strong 字)/`danger`/`warning`/`outline`；mono 字体 11px。

`card.tsx`：
```tsx
export function Card({ className = '', ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-[6px] border border-border bg-white ${className}`} {...p} />
}
```

`select.tsx`：原生 select 包一层统一样式（`h-9 rounded-[6px] border border-border bg-white px-2 text-sm`），选项由 props 传入；移动端原生体验最好。

`segmented.tsx`：分段单选（用于平台/时间窗），实现为 `inline-flex rounded-[6px] border border-border p-0.5` 容器内 `button`，选中项 `bg-foreground text-background`。

`dialog.tsx`：客户端组件，`<dialog>` 原生元素 + backdrop 样式，用于游客收藏引导；`useRef` + effect open/close，`onClose` 回调。

`skeleton.tsx`：`<div className="animate-pulse bg-muted" />`，商品卡骨架按 2:3 比例。

`input.tsx`：`h-9 rounded-[6px] border border-border bg-white px-3 text-sm placeholder:text-muted-foreground`。

- [ ] **Step 2: Logo / Header / Footer**

`logo.tsx`：
```tsx
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span className="h-1.5 w-1.5 bg-accent" aria-hidden />
      trendpick
    </span>
  )
}
```

`header.tsx`（server component，h-14 粘性 + bg-background/95 backdrop-blur 边框底线）：左 Logo（Link 到 `/`）；中（≥lg 内联）：`<ProductFilters variant="header">`（Task 18 提供占位 div，本任务先渲染空占位避免依赖）；右：语言 Select（en/zh，切换即 `router.replace`）+ 登录态（client `user-menu.tsx`：游客 Log in(outline)+Sign up(default)；登录后邮箱缩写头像下拉：Favorites/Account/Log out）。

`footer.tsx`：border-t，`trendpick · © 2026 · Privacy / Terms / Sitemap`（next-intl Link），高度 48px，mono 12px 辅助色。

- [ ] **Step 3: locale layout** `src/app/[locale]/layout.tsx`：

```tsx
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, setRequestLocale } from 'next-intl/server'
import { Header } from '@/components/site/header'
import { Footer } from '@/components/site/footer'

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'zh' }]
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: { locale: string } }) {
  setRequestLocale(params.locale)
  return (
    <NextIntlClientProvider messages={await getMessages()}>
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    </NextIntlClientProvider>
  )
}
```

- [ ] **Step 4: Commit**：`git add -A; git commit -m "feat(web): ui primitives and site shell"`

### Task 18: 首页榜单（SSR/ISR + 筛选 + 状态全覆盖）

**Files:** Create `src/app/[locale]/page.tsx`、`src/components/product/{product-card.tsx,filters.tsx,grid.tsx,risers.tsx}`、`src/lib/query.ts`、`src/app/sitemap.ts`、`src/app/robots.ts`

- [ ] **Step 1: query 工具** `src/lib/query.ts`（筛选 ↔ URL 同步）：

```ts
export const PLATFORMS = ['tiktok', 'amazon'] as const
export const WINDOWS = ['7d', '30d', '120d'] as const

export interface FilterState {
  platform?: string
  country?: string
  category?: string
  window?: string
  page?: number
}

export function toQuery(f: FilterState): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) if (v != null && v !== '' && !(k === 'page' && v === 1)) q.set(k, String(v))
  const s = q.toString()
  return s ? `?${s}` : ''
}
```

- [ ] **Step 2: ProductCard**（图 2:3 防CLS、排名角标、NEW、价格/增长 mono、收藏星、整卡链接）

结构（server component，`tp-enter` 由客户端包一层检测 isNew）：
```tsx
<Link href={{ pathname: '/product/[slug]', params: { slug } }} className="group block">
  <Card className="h-full overflow-hidden transition-colors group-hover:border-zinc-400">
    <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
      {imageUrl ? (
        <img src={imageUrl} alt={title} className="h-full w-full object-cover" loading="lazy" width={400} height={600} />
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground"><ImageIcon size={20} /></div>
      )}
      <span className="absolute left-1.5 top-1.5 font-mono text-sm font-semibold text-white mix-blend-difference">{rank}</span>
      {isNew && <span className="absolute right-1.5 top-1.5 rounded-[4px] bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] text-accent-strong">NEW</span>}
      <FavStar productId={id} className="absolute bottom-1.5 right-1.5" />
    </div>
    <div className="p-3">
      <p className="line-clamp-2 min-h-10 text-[15px] font-medium leading-5">{title}</p>
      <div className="mt-2 flex items-baseline justify-between font-mono text-sm">
        <span>{fmtPrice(price)}</span>
        <span className={growthPct && growthPct > 0 ? 'text-accent-strong' : growthPct && growthPct < 0 ? 'text-destructive' : 'text-muted-foreground'}>{fmtGrowth(growthPct)}</span>
      </div>
      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
        <span>{platform} · {country}</span>
        <Badge variant="outline">score {score}</Badge>
      </div>
    </div>
  </Card>
</Link>
```
`FavStar`（client）：游客点击 → Dialog "Save favorites" + Log in / Create account（t `fav.loginRequired`）；登录态 POST/DELETE `/api/favorites`。图片先用 `<img>`（抓取源域名已白名单，next/image 需 loader 探测成本高——首版 `<img>` + 固定宽高属性防 CLS 即可）。

- [ ] **Step 3: Filters**（client component，受控 + URL 同步）：平台 Segmented(All/TikTok/Amazon)、国家 Select（`/api/meta` 传入）、类目 Select、时间窗 Segmented(7d/30d/120d)；变更后 `router.replace(pathname + toQuery(f))`；<lg 折叠为 Sheet 触发按钮 "Filters"（Button + Dialog 实现抽屉）。

- [ ] **Step 4: 首页** `page.tsx`（server）：

```tsx
import { setRequestLocale } from 'next-intl/server'

export const revalidate = 60

export default async function HomePage({ params, searchParams }: { params: { locale: string }; searchParams: Record<string, string | string[] | undefined> }) {
  setRequestLocale(params.locale)
  const f: FilterState = {
    platform: sp('platform'), country: sp('country'), category: sp('category'),
    window: sp('window'), page: Number(sp('page') ?? 1) || 1,
  }
  const [list, meta] = await Promise.all([
    api<ProductList>(`/api/products${toQuery({ ...f, pageSize: 24 })}`),
    api<{ countries: string[]; categories: string[]; lastSyncAt: string | null }>('/api/meta'),
  ])
  const t = await getTranslations({ locale: params.locale, namespace: 'home' })
  // 渲染：标题区(H2 + mono 时间戳) + Risers(横向 Top risers) + Filters + Grid(空/骨架/错误态) + Load more
}
```
渲染规则（对照设计文档 4.1）：
- `list == null` → 错误态（"Failed to load" + Retry=刷新链接）
- `list.items.length === 0` → 空态（Database 图标 + t empty/emptyHint + 8 卡骨架）
- 时间戳：`fmtTimeAgo(lastSyncAt)`，若 >30min 加 `text-warning` + title tooltip
- Load more：`<Link href=?page=n+1>` 保留其余筛选参数
- `sp()` 为单值读取辅助函数

- [ ] **Step 5: Top risers** `risers.tsx`：`GET /api/products?sort=growth&window=7d&pageSize=5`，横向滚动卡带（`flex gap-4 overflow-x-auto`），移动端可横滑，卡片复用 ProductCard 的紧凑变体（w-40）。

- [ ] **Step 6: SEO 文件**

`src/app/sitemap.ts`：
```ts
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const list = await api<ProductList>('/api/products?pageSize=60&sort=newest')
  const items = list?.items ?? []
  return [
    { url: `${SITE}/`, changeFrequency: 'hourly', priority: 1 },
    { url: `${SITE}/zh`, changeFrequency: 'hourly', priority: 0.5 },
    ...items.map((p) => ({ url: `${SITE}/product/${p.slug}`, lastModified: new Date(p.firstSeenAt), changeFrequency: 'daily' as const, priority: 0.7 })),
  ]
}
```
`SITE` 来自 `process.env.SITE_URL ?? 'http://localhost:3000'`。

`src/app/robots.ts`：允许全部，`Disallow: ['/api/', '/*/favorites', '/*/account', '/*/login', '/*/register']`，`Sitemap: ${SITE}/sitemap.xml`。

- [ ] **Step 7: 验证 + Commit**：`pnpm --filter @trendpick/web build` 通过；`git add -A; git commit -m "feat(web): trending homepage with filters and full states"`

### Task 19: 商品详情（SSR + JSON-LD + 面包屑 + 历史图）

**Files:** Create `src/app/[locale]/product/[slug]/page.tsx`、`src/components/product/{sparkline.tsx,detail-view.tsx}`

- [ ] **Step 1: Sparkline**（纯 SVG，无图表库）：props `points: {capturedAt:string; score:number}[]`，计算 min/max 归一化，polyline + 末点圆点；`viewBox="0 0 320 96"` preserveAspectRatio none，`h-24 w-full`；空数据返回 muted 占位文本。辅助函数 `buildPath()` 提出为纯函数并加 Vitest 2 例（空数组、归一化端点）。

- [ ] **Step 2: 详情页**：

```tsx
export const revalidate = 300

export async function generateMetadata({ params }: { params: { locale: string; slug: string } }): Promise<Metadata> {
  const p = await api<ProductDetail>(`/api/products/${params.slug}`)
  if (!p) return { title: 'Not found' }
  const title = `${p.title} — Trend & Price History | TrendPick`
  const desc = `${p.title}: rank #${p.rank ?? '—'} on ${p.platform} ${p.country}, score ${p.score}. Track price, rank and growth history.`
  return {
    title, description: desc,
    alternates: { canonical: `/product/${params.slug}`, languages: { en: `/product/${p.slug}`, zh: `/zh/product/${p.slug}` } },
    openGraph: { title, description: desc, type: 'website', images: p.imageUrl ? [p.imageUrl] : [] },
  }
}

export default async function ProductPage({ params }: { params: { locale: string; slug: string } }) {
  const p = await api<ProductDetail>(`/api/products/${params.slug}`)
  if (!p) notFound()
  // 左：图（2:3, w-sm 全宽 / lg w-96）+ 右：H1 标题、价格、增长率、score Badge、平台/国家/类目 mono 元信息、View source 外链(a rel="nofollow noopener" target=_blank, href=p.url)、收藏按钮(FavStar 横向变体)
  // 历史区：Sparkline(rank/growthPct/score 三条可切换需 state → 拆 client 子组件 HistoryPanel) + 最近 10 条快照表格(mono)
  // Related：grid 3-6 卡
  // JSON-LD: Product schema
}
```
JSON-LD（服务器渲染进 HTML）：
```tsx
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Product', name: p.title, image: p.imageUrl ?? undefined,
  url: `${SITE}/product/${p.slug}`,
  offers: p.price != null ? { '@type': 'Offer', price: p.price, priceCurrency: 'USD', availability: 'https://schema.org/InStock' } : undefined,
}) }} />
```
面包屑（含 JSON-LD BreadcrumbList）：Home / {platform} / {category} / title。

- [ ] **Step 3: 验证 + Commit**：build 通过；`git add -A; git commit -m "feat(web): product detail with SEO and history"`

### Task 20: 认证 / 收藏 / 账号页（client）

**Files:** Create `src/app/[locale]/login/page.tsx`、`register/page.tsx`、`favorites/page.tsx`、`account/page.tsx`、`src/lib/auth.ts`

- [ ] **Step 1: auth 客户端** `src/lib/auth.ts`（client only）：

```ts
'use client'
const KEY = 'tp_token'

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(KEY)
}
export function setToken(t: string) {
  localStorage.setItem(KEY, t)
}
export function clearToken() {
  localStorage.removeItem(KEY)
}
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}`, ...init.headers } })
}
```
页面 metadata：统一 `export const metadata = { robots: { index: false } }`。

- [ ] **Step 2: login/register**（client）：email/password 表单（Input + Button）→ POST `/api/auth/login|register`（走 Next rewrite 代理）→ 成功 `setToken` + `router.replace('/favorites')`；失败内联错误（t auth.invalid / auth.taken）；底部切换链接。register 成功直接登录。

- [ ] **Step 3: favorites**（client）：挂载时 `GET /api/favorites`；渲染 ProductCard 网格（复用）；空态（star 图标 + t fav.empty/emptyHint）；未登录 redirect `/login`。删除：卡片星标 toggle（authFetch DELETE）后本地移除。

- [ ] **Step 4: account**（client）：`GET /api/auth/me` 展示邮箱；改密表单 POST `/api/auth/change-password`（若 Phase B 未提供则前端先隐藏该块——以 Task 8 实际路由为准）；语言偏好 Select（写 localStorage + 切换 locale）。

- [ ] **Step 5: Commit**：`git add -A; git commit -m "feat(web): auth favorites account pages"`

### Task 21: 法务页 / 404 / 收口

**Files:** Create `src/app/[locale]/legal/privacy/page.tsx`、`legal/terms/page.tsx`、`src/app/[locale]/not-found.tsx`、`src/app/not-found.tsx`

- [ ] **Step 1:** privacy/terms：静态 MDX 风格长文本组件（标题 + 段落，en/zh 双语内容写进 messages 或页面内三元），`metadata: { title: 'Privacy Policy' }` 收录。
- [ ] **Step 2:** not-found：404 大数字（mono）+ 返回首页 Link；`src/app/not-found.tsx` 兜根路径。
- [ ] **Step 3: 收口**：`pnpm --filter @trendpick/web build` 0 错误；`pnpm --filter @trendpick/web test` 全绿（format 2 + sparkline 2 = 4）；`git add -A; git commit -m "feat(web): legal pages and 404"`

## Phase E：超管后台 SPA（Vite）

> API 契约（Admin 均带 `Authorization: Bearer`）：`POST /api/admin/auth/login` → `{token,mustChangePassword}`；`POST /api/admin/auth/change-password`；`GET /api/admin/auth/me`；`GET /api/admin/dashboard` → `{kpis:{products,snapshots24h,new24h,activeUsers,favorites,failureRate},sourceHealth[],topMovers[]}`；`GET /api/admin/products?search&platform&status&page`；`PUT /api/admin/products/:id/flags`；`GET /api/admin/products/:id`（含 snapshots）；`GET /api/admin/sources` / `PUT /api/admin/sources/:key`（enabled/intervalMinutes） / `POST /api/admin/sources/:key/run`；`GET/PUT /api/admin/settings`；`GET /api/admin/users?search&page` / `PUT /api/admin/users/:id/status`；`GET /api/admin/update/{check,status,history}`、`POST /api/admin/update/execute`。登录失败响应 `{message}`；首登 `mustChangePassword=true` 时所有非改密接口 403。

### Task 22: admin 应用骨架（Vite + Router + API 客户端 + 守卫）

**Files:** Create `apps/admin/package.json`、`vite.config.ts`、`tsconfig.json`、`tailwind.config.ts`、`postcss.config.mjs`、`index.html`、`src/main.tsx`、`src/app.css`、`src/lib/{api.ts,auth.ts}`、`src/router.tsx`、`src/components/guard.tsx`

- [ ] **Step 1: package.json**

```json
{
  "name": "@trendpick/admin",
  "private": true,
  "scripts": { "dev": "vite --port 3001", "build": "tsc -b && vite build", "preview": "vite preview --port 3001", "test": "vitest run" },
  "dependencies": {
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "react-router-dom": "6.26.0",
    "lucide-react": "0.427.0"
  },
  "devDependencies": {
    "typescript": "5.5.4",
    "@types/react": "18.3.3",
    "@types/react-dom": "18.3.0",
    "@vitejs/plugin-react": "4.3.1",
    "vite": "5.4.2",
    "tailwindcss": "3.4.10",
    "postcss": "8.4.41",
    "autoprefixer": "10.4.20",
    "vitest": "2.0.5"
  }
}
```

- [ ] **Step 2: vite.config.ts**（dev 代理 /api → 4000，生产由 nginx 反代）：

```ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 3001, proxy: { '/api': 'http://localhost:4000' } },
  build: { outDir: 'dist' },
})
```

- [ ] **Step 3: tokens CSS** `src/app.css`：同 web 的 globals.css（:root 变量 + tailwind 指令 + `@keyframes` 不需要 tp-enter）。

- [ ] **Step 4: api 客户端** `src/lib/api.ts`：

```ts
const KEY = 'tp_admin_token'
export const getToken = () => localStorage.getItem(KEY)
export const setToken = (t: string) => localStorage.setItem(KEY, t)
export const clearToken = () => localStorage.removeItem(KEY)

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}`, ...init.headers },
  })
  if (res.status === 401) { clearToken(); window.location.href = '/login' }
  if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => ({}))).message ?? `HTTP ${res.status}`)
  return res.json() as Promise<T>
}
```

- [ ] **Step 5: 路由与守卫** `src/router.tsx`：

```tsx
import { Navigate, Route, Routes } from 'react-router-dom'
import { Guard } from './components/guard'

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Guard />}>
        <Route element={<Shell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="/users" element={<Users />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/update" element={<Update />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
```
`guard.tsx`：无 token → `/login`；有 token 但 `mustChangePassword`（存 localStorage 标记）→ 重定向 `/login?force=1`（登录页切换到改密表单）。`Outlet` 渲染。

- [ ] **Step 6: Commit**：`git add -A; git commit -m "feat(admin): vite skeleton with api client and guard"`

### Task 23: 登录 + 强制改密

**Files:** Create `src/pages/login.tsx`

- [ ] **Step 1:** 居中 Card（w-96）：Logo + "Admin Console" 标题；email/password 输入（default 值空，不预填 admin）；提交 `POST /api/admin/auth/login`；成功：`setToken`、localStorage 记 `mustChangePassword`、true 时停留本页渲染改密表单（新密码 + 确认，`POST /api/admin/auth/change-password` body `{newPassword}`，成功清标记并跳 `/`），否则直接跳 `/`。失败：内联红字（ApiError.message）。加载中按钮 disabled + "Signing in…"。
- [ ] **Step 2: Commit**：`git add -A; git commit -m "feat(admin): login with forced password change"`

### Task 24: Shell + 仪表盘

**Files:** Create `src/components/shell.tsx`、`src/components/update-banner.tsx`、`src/components/ui.tsx`、`src/pages/dashboard.tsx`

- [ ] **Step 1: ui.tsx**：web 同款基元（Button/Badge/Card/Input/Select/Skeleton/Table）——因两端框架场景不同（RSC vs CSR）复制实现而非共享包，保持 6px 圆角与色 token 一致。

- [ ] **Step 2: shell.tsx**：固定左侧栏（lg w-60；<lg 抽屉 + 顶栏汉堡）；分组"运营"（仪表盘 LayoutDashboard / 商品 Package / 数据源 Database / 用户 Users）与"系统"（设置 Settings / 在线更新 RefreshCw，全部 Lucide 图标）；底部 `v{APP_VERSION}`（来自 `GET /api/admin/update/status` 或 `/api/health` 的 version 字段缓存到 localStorage）；顶条 h-12：面包屑（当前路由映射）+ 右侧管理员徽标 + 退出（clearToken → /login）。内容区 p-6，`<Outlet/>`。

- [ ] **Step 3: update-banner.tsx`**：挂载后每 10s 轮询 `GET /api/admin/update/status`；当 `file.status === 'running'` 时内容区顶部渲染琥珀横幅 `Update in progress — actions paused`（bg-amber-50 文字 warning 边框 warning/30）；成功/回滚时显示一次绿色/红色 toast 后消失（简单 setTimeout state）。

- [ ] **Step 4: dashboard.tsx`**：`GET /api/admin/dashboard`：
  - KPI 网格（4 列，Card + mono 大数字）：products / new24h / snapshots24h / failureRate(%)（失败率 >5% 用 warning 色）
  - sourceHealth 表：source/platform/lastSyncAt(fmtTimeAgo)/状态 Badge（ok=success, degraded=warning, down=danger）/错误信息截断
  - topMovers 表：title/platform/growthPct/score（同前台增长率配色）
  - loading：8 个 Skeleton；error：内联 Failed + Retry（window.location.reload）

- [ ] **Step 5: Commit**：`git add -A; git commit -m "feat(admin): shell and dashboard"`

### Task 25: 商品管理 + 商品详情 + 用户管理

**Files:** Create `src/pages/products.tsx`、`src/pages/product-detail.tsx`、`src/pages/users.tsx`

- [ ] **Step 1: products.tsx**：工具栏（search Input 防抖 300ms、platform Select(all/tiktok/amazon)、status Select(all/normal/pinned/hidden)）→ `GET /api/admin/products?...`；表格列：图(40×60 缩略)/标题(截断 40)/平台/价格/增长/score/状态(置顶→"Pinned" Badge, 隐藏→"Hidden" danger)/操作（置顶/取消置顶、隐藏/恢复 → `PUT :id/flags` 后刷新当前页）；分页（prev/next + `page/total`，mono）；<md：行式卡片（图+标题+状态+操作，隐藏次要列）。
- [ ] **Step 2: product-detail.tsx`**：`GET /api/admin/products/:id`；头部：图 + 标题 + 元信息 + flag 操作；快照历史表（capturedAt mono / rank / growthPct / score，倒序，最多 50）；快照 score 列旁画 mini sparkline（复用 SVG polyline 思路，40×16）。
- [ ] **Step 3: users.tsx**：`GET /api/admin/users?search&page`；列：id/email/注册时间/状态(active/disabled)/收藏数/操作（Disable/Enable → `PUT :id/status` body `{status}`，二次确认 `<dialog>`）。
- [ ] **Step 4: Commit**：`git add -A; git commit -m "feat(admin): products users management"`

### Task 26: 数据源 + 站点设置

**Files:** Create `src/pages/sources.tsx`、`src/pages/settings.tsx`

- [ ] **Step 1: sources.tsx**：`GET /api/admin/sources`；每源 Card：名称/平台/描述、lastSyncAt、状态 Badge、近 24h 成功率（若返回）、开关（enabled 切换 → `PUT :key`）、intervalMinutes Input（number，save 按钮）、"Run now" 按钮（`POST :key/run` → 按钮 loading → 完成刷新）。熔断中（circuit state open）显示 warning Badge "Circuit open — cooling down"。
- [ ] **Step 2: settings.tsx**：`GET /api/admin/settings` → 表单分组：
  - 基础：siteName、siteUrl（域名，Input，placeholder example.com）、contactEmail
  - SEO：metaTitle、metaDescription（textarea，计字符数 /160）
  - 功能：registrationEnabled（checkbox → Switch 样式）
  - 安全：新密码（当前管理员改密，调 `/api/admin/auth/change-password`）
  保存按钮 → `PUT /api/admin/settings` → 成功顶部绿 toast。表单 dirty 状态才可保存。
- [ ] **Step 3: Commit**：`git add -A; git commit -m "feat(admin): sources and settings pages"`

### Task 27: 在线更新页 + admin 收口

**Files:** Create `src/pages/update.tsx`

- [ ] **Step 1:** `GET /api/admin/update/check`：卡片显示 current（mono）/ latest / updateAvailable；changelog（notes markdown 纯文本预览，`whitespace-pre-wrap`）；`updateAvailable` 时主按钮 "Update to {latest}"（confirm dialog：说明将备份数据库并重启服务）→ `POST /api/admin/update/execute` body `{version: latest}` → 轮询 `GET status`（2s）显示 step（pull/backup/restart/verify）进度条（4 段 step 指示器，running 高亮当前）；status success → 成功横幅 + 刷新版本；rolled_back/failed → 红色失败详情 + "View history"。
- [ ] **Step 2:** 历史 tab：`GET /api/admin/update/history` 表（fromVersion→toVersion/status/startedAt/finishedAt，mono）。
- [ ] **Step 3: 收口**：`pnpm --filter @trendpick/admin build` 0 错误（tsc + vite）；`git add -A; git commit -m "feat(admin): online update page and finalization"`

## Phase F：部署与交付

### Task 28: Dockerfile（server 多角色 / web / admin）

**Files:** Create `apps/server/Dockerfile`、`apps/web/Dockerfile`、`apps/admin/Dockerfile`、`apps/admin/nginx.conf`、`docker/entrypoint.sh`

- [ ] **Step 1: server Dockerfile**（构建期编译，运行期按 ROLE 切换；同一镜像 4 角色）：

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile || pnpm install
COPY packages/shared packages/shared
COPY apps/server apps/server
RUN cd apps/server && pnpm prisma generate && pnpm build

FROM node:20-alpine
WORKDIR /app
RUN apk add --no-cache docker-cli curl tzdata
ENV NODE_ENV=production ROLE=api
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/apps/server/prisma ./apps/server/prisma
COPY --from=build /app/apps/server/package.json ./apps/server/
COPY --from=build /app/packages/shared/package.json ./packages/shared/
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD curl -sf http://localhost:4000/api/health || exit 1
ENTRYPOINT ["/entrypoint.sh"]
```

- [ ] **Step 2: entrypoint.sh**（ROLE=api 只起 Nest；worker 只起 worker；all 并发两个 node 进程 + wait -n；updater 起 update-runner）：

```sh
#!/bin/sh
set -e
cd /app/apps/server

case "${ROLE:-api}" in
  api)
    if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
      echo "[entrypoint] applying prisma migrations"
      npx prisma migrate deploy || echo "[entrypoint] migration skipped/failed - continuing"
    fi
    exec node dist/main.js
    ;;
  worker)
    if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
      npx prisma migrate deploy || true
    fi
    exec node dist/scraper/runtime.js
    ;;
  all)
    npx prisma migrate deploy || true
    node dist/main.js &
    API_PID=$!
    node dist/scraper/runtime.js &
    WORKER_PID=$!
    wait -n $API_PID $WORKER_PID
    exit $?
    ;;
  updater)
    exec node dist/update-runner.js
    ;;
  *)
    echo "unknown ROLE=${ROLE}"; exit 1
    ;;
esac
```

- [ ] **Step 3: web Dockerfile**（standalone 输出，运行仅 3000）：

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile || pnpm install
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN cd apps/web && pnpm build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public 2>/dev/null || true
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
```

- [ ] **Step 4: admin Dockerfile + nginx**（静态 + /api 反代到 server 服务名）：

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/admin/package.json apps/admin/
RUN pnpm install --frozen-lockfile || pnpm install
COPY apps/admin apps/admin
RUN cd apps/admin && pnpm build

FROM nginx:1.27-alpine
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
```

`nginx.conf`：
```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;
  gzip on;
  gzip_types text/css application/javascript application/json image/svg+xml;
  location /api/ {
    proxy_pass http://server:4000/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
  }
  location / { try_files $uri $uri/ /index.html; }
}
```

- [ ] **Step 5: 验证**：本机 `docker build`（若本机无 Docker 则由 Actions 首跑验证；本地至少 `pnpm -r build` 全通过保证构建链完整）
- [ ] **Step 6: Commit**：`git add -A; git commit -m "build: multi-role dockerfiles"`

### Task 29: compose + 环境样例

**Files:** Create `docker-compose.yml`、`.env.example`、`docker/README-env.md`（可选并入 README）

- [ ] **Step 1: .env.example**（全部带注释默认值）：

```bash
# ===== TrendPick 环境 =====
# 镜像版本（在线更新系统会改写此值）
TAG=latest
# 镜像仓库前缀（开源用户改为自己的 GHCR fork；Actions 注入 ghcr.io/<owner>）
IMAGE_PREFIX=ghcr.io/laobi465/baokuan1

# 站点（后台"设置"里可再改，此处为首启默认）
SITE_URL=http://localhost:3000

# PostgreSQL
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=trendpick
POSTGRES_USER=trendpick
POSTGRES_PASSWORD=change-me-strong

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# 安全（安装脚本自动生成随机值）
JWT_SECRET=change-me-random-32-chars
ADMIN_INITIAL_PASSWORD=admin123

# GitHub 在线更新（可选：私有仓库 token 提升速率限制）
GITHUB_REPO=laobi465/baokuan1
GITHUB_TOKEN=

# 更新器
APP_DIR=/opt/trendpick
UPDATE_STATUS_FILE=/data/update-status.json

# web 内网取数
API_INTERNAL_URL=http://server:4000
API_PROXY_URL=http://server:4000
```

- [ ] **Step 2: docker-compose.yml**：

```yaml
name: trendpick

x-common-env: &common-env
  DATABASE_URL: postgresql://${POSTGRES_USER:-trendpick}:${POSTGRES_PASSWORD}@${POSTGRES_HOST:-postgres}:${POSTGRES_PORT:-5432}/${POSTGRES_DB:-trendpick}
  POSTGRES_HOST: ${POSTGRES_HOST:-postgres}
  POSTGRES_PORT: ${POSTGRES_PORT:-5432}
  POSTGRES_DB: ${POSTGRES_DB:-trendpick}
  POSTGRES_USER: ${POSTGRES_USER:-trendpick}
  POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
  REDIS_HOST: ${REDIS_HOST:-redis}
  REDIS_PORT: ${REDIS_PORT:-6379}
  JWT_SECRET: ${JWT_SECRET}
  GITHUB_REPO: ${GITHUB_REPO:-}
  GITHUB_TOKEN: ${GITHUB_TOKEN:-}
  APP_VERSION: ${TAG:-latest}

services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-trendpick}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB:-trendpick}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-trendpick} -d ${POSTGRES_DB:-trendpick}"]
      interval: 10s
      timeout: 5s
      retries: 10
    networks: [trendpick]

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    volumes:
      - redis_data:/data
    networks: [trendpick]

  server:
    image: ${IMAGE_PREFIX}/server:${TAG:-latest}
    restart: unless-stopped
    environment:
      <<: *common-env
      ROLE: api
      RUN_MIGRATIONS: "1"
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_started }
    ports:
      - "127.0.0.1:4000:4000"
    networks: [trendpick]

  worker:
    image: ${IMAGE_PREFIX}/server:${TAG:-latest}
    restart: unless-stopped
    environment:
      <<: *common-env
      ROLE: worker
      RUN_MIGRATIONS: "0"
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_started }
    networks: [trendpick]

  web:
    image: ${IMAGE_PREFIX}/web:${TAG:-latest}
    restart: unless-stopped
    environment:
      API_INTERNAL_URL: http://server:4000
      API_PROXY_URL: http://server:4000
      SITE_URL: ${SITE_URL:-http://localhost:3000}
    depends_on: [server]
    ports:
      - "3000:3000"
    networks: [trendpick]

  admin:
    image: ${IMAGE_PREFIX}/admin:${TAG:-latest}
    restart: unless-stopped
    depends_on: [server]
    ports:
      - "3001:80"
    networks: [trendpick]

  updater:
    image: ${IMAGE_PREFIX}/server:${TAG:-latest}
    profiles: ["update"]
    environment:
      <<: *common-env
      ROLE: updater
      APP_DIR: ${APP_DIR:-/opt/trendpick}
      UPDATE_STATUS_FILE: /data/update-status.json
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ${APP_DIR:-.}:/opt/trendpick
      - update_status:/data
    networks: [trendpick]

  # 首次安装引导：建表 + 种子（跑完退出）
  installer:
    image: ${IMAGE_PREFIX}/server:${TAG:-latest}
    profiles: ["install"]
    environment:
      <<: *common-env
      ROLE: api
      RUN_MIGRATIONS: "1"
      BOOTSTRAP_ADMIN_PASSWORD: ${ADMIN_INITIAL_PASSWORD:-admin123}
    depends_on:
      postgres: { condition: service_healthy }
    networks: [trendpick]
    entrypoint: ["sh", "-c", "cd /app/apps/server && npx prisma migrate deploy && node dist/bootstrap.js && echo '[installer] done'"]

volumes:
  postgres_data:
  redis_data:
  update_status:

networks:
  trendpick:
```

- [ ] **Step 3: bootstrap 脚本**（server 侧已有 seed 逻辑；确保 `dist/bootstrap.js` 存在：写 `apps/server/src/bootstrap.ts`——幂等创建 admin（若不存在，用 `ADMIN_INITIAL_PASSWORD` 或 admin123 + mustChangePassword=true）并启用全部默认数据源）
- [ ] **Step 4: Commit**：`git add -A; git commit -m "build: compose stack with installer and updater profiles"`

### Task 30: install.sh 一键安装（SSH 兼容）

**Files:** Create `install.sh`

- [ ] **Step 1:** 用法：`curl -fsSL https://raw.githubusercontent.com/laobi465/baokuan1/main/install.sh | bash -s -- --domain example.com [--dir /opt/trendpick] [--prefix ghcr.io/laobi465/baokuan1] [--cn]`

脚本要点（全部 POSIX sh，兼容 Ubuntu/Debian/CentOS/AlmaLinux/Rocky/宝塔）：
1. `set -eu`；探测 docker：无则 `curl -fsSL https://get.docker.com | sh`（--cn 时走 aliyun 镜像源安装器 + registry mirror 写 daemon.json）
2. 探测 docker compose（`docker compose version` 失败则装 `docker-compose-plugin` 或 pip docker-compose）
3. `mkdir -p $DIR`；已存在 `.env` 则保留（升级安装），否则生成：随机 `POSTGRES_PASSWORD`/`JWT_SECRET`（`openssl rand` 回退 `head -c /dev/urandom | md5sum`），写 `.env`（含 TAG=latest、IMAGE_PREFIX、SITE_URL=https://$domain）
4. 下载 `docker-compose.yml`（从 raw.githubusercontent，--cn 时用 ghproxy 前缀）
5. `docker compose --profile install run --rm installer`（建表 + 种 admin）
6. `docker compose up -d postgres redis server worker web admin`
7. 轮询 `curl -sf http://127.0.0.1:4000/api/health` 最多 120s
8. 输出摘要（站点 URL、后台 URL、admin 用户名、初始密码、`.env` 位置、常用命令：logs/upgrade/uninstall）；提示"请在后台设置中绑定域名并尽快修改初始密码"
- [ ] **Step 2: 自测**：本地 `sh -n install.sh` 语法检查 + 在有 Docker 的环境跑通一次（无 Docker 环境交付 Actions/用户验证）
- [ ] **Step 3: Commit**：`git add -A; git commit -m "feat: one-click install script"`

### Task 31: GitHub Actions（CI + Release + GHCR）

**Files:** Create `.github/workflows/ci.yml`、`.github/workflows/release.yml`

- [ ] **Step 1: ci.yml**（push/PR 到 main/dev：install → typecheck/test/build）：

```yaml
name: CI
on:
  push: { branches: [main, dev] }
  pull_request: { branches: [main, dev] }
jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 8 }
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm -r --filter './packages/*' --filter './apps/*' test
      - run: pnpm -r build
```

- [ ] **Step 2: release.yml**（tag v* 时：构建三镜像推 GHCR + 生成 Release，changelog 取 CHANGELOG.md 对应段落）：

```yaml
name: Release
on:
  push: { tags: ['v*'] }
permissions: { contents: write, packages: write }
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 8 }
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - name: Set version
        run: echo "VERSION=${GITHUB_REF_NAME}" >> $GITHUB_ENV
      - name: Build & push images
        run: |
          echo "${{ secrets.GITHUB_TOKEN }}" | docker login ghcr.io -u ${{ github.actor }} --password-stdin
          docker build -t ghcr.io/${{ github.repository_owner }}/trendpick-server:${{ env.VERSION }} -f apps/server/Dockerfile .
          docker build -t ghcr.io/${{ github.repository_owner }}/trendpick-server:latest -f apps/server/Dockerfile .
          docker build -t ghcr.io/${{ github.repository_owner }}/trendpick-web:${{ env.VERSION }} -f apps/web/Dockerfile .
          docker build -t ghcr.io/${{ github.repository_owner }}/trendpick-web:latest -f apps/web/Dockerfile .
          docker build -t ghcr.io/${{ github.repository_owner }}/trendpick-admin:${{ env.VERSION }} -f apps/admin/Dockerfile .
          docker build -t ghcr.io/${{ github.repository_owner }}/trendpick-admin:latest -f apps/admin/Dockerfile .
          docker push ghcr.io/${{ github.repository_owner }}/trendpick-server:${{ env.VERSION }}
          docker push ghcr.io/${{ github.repository_owner }}/trendpick-server:latest
          docker push ghcr.io/${{ github.repository_owner }}/trendpick-web:${{ env.VERSION }}
          docker push ghcr.io/${{ github.repository_owner }}/trendpick-web:latest
          docker push ghcr.io/${{ github.repository_owner }}/trendpick-admin:${{ env.VERSION }}
          docker push ghcr.io/${{ github.repository_owner }}/trendpick-admin:latest
      - name: Create GitHub Release
        run: |
          gh release create "${{ env.VERSION }}" --title "TrendPick ${{ env.VERSION }}" --notes-file <(awk "/## ${{ env.VERSION }}/{flag=1;next}/^## /{flag=0}flag" CHANGELOG.md || echo "See commits")
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- [ ] **Step 3: Commit**：`git add -A; git commit -m "ci: build test release pipelines"`

### Task 32: 文档 + CHANGELOG + 终验

**Files:** Create `README.md`、`CHANGELOG.md`、`docs/deploy-baota.md`、`apps/server/VERSION`（内容 `v1.0.0`）

- [ ] **Step 1: README.md** 章节：项目简介（海外爆款选品平台：TikTok/Amazon 榜单实时聚合、热度评分、筛选收藏）/ 功能列表 / 技术栈表 / 快速开始（一键命令 + 手动 docker compose 两条路径）/ 环境变量表（从 .env.example 提炼）/ 在线更新说明（后台 → 在线更新）/ 常见问题（首启 15 分钟出数据、PostgreSQL 16 要求、防火墙端口 3000/3001、如何绑定域名→反代示例）/ 宝塔部署指引链接 docs/deploy-baota.md / License。无 emoji，用文本标记。
- [ ] **Step 2: CHANGELOG.md** 首条 `## v1.0.0`（init 段落列出全部首版能力）。
- [ ] **Step 3: docs/deploy-baota.md**：宝塔面板 Docker 部署教程——前提（面板 ≥7.x 安装 Docker 管理器）/ 步骤 1 SSH 跑 install.sh / 步骤 2 宝塔"网站"→添加站点（域名）/ 步骤 3 反向代理到 127.0.0.1:3000（后台 3001，建议限定 IP 或加 BasicAuth）/ 步骤 4 SSL（Let's Encrypt 一键）/ 步骤 5 登录后台改密与站点设置 / 升级（后台在线更新 或 重跑 install.sh）/ 常见问题（compose 权限、镜像拉取慢 → 配置镜像加速）。
- [ ] **Step 4: 终验**
  - `pnpm -r test` 全绿（shared 4 + web 4 + server 18+，合计 ≥26）
  - `pnpm -r build` 全部成功（shared/server/web/admin）
  - `sh -n install.sh` 通过
  - `git add -A; git commit -m "docs: readme changelog baota guide and final verification"`

---

## 交付完成标准（DoD）

1. `pnpm -r test` 与 `pnpm -r build` 在 Node 20 全绿
2. `docker compose --profile install run --rm installer && docker compose up -d` 拉起全家桶，`/api/health` 返回 200
3. 前台 `/` 榜单 SSR 渲染（无数据时空态文案正确），`/product/[slug]` JSON-LD 可在 view-source 验证
4. 后台 `/login` 用 admin/admin123 首登 → 强制改密 → 仪表盘 KPI 正常
5. 后台"在线更新"能检测 GitHub latest（无网环境降级为 null 不报错）
6. README 一键命令与宝塔教程步骤完整无占位

