# TrendPick 生产级续建计划（Phase E 超管后台 + Phase F 部署交付）

> 依据：`docs/superpowers/plans/2026-08-31-trendpick-full-implementation.md`（权威实施计划）、`docs/specs/*`（设计文档）。
> 本计划仅覆盖剩余工作（Phase E + Phase F + 探索发现的缺口修复），并**修正计划文档中与实际代码不符的 API 契约**。

---

## 一、摘要

续建 TrendPick 至生产级可运行：完成超管后台 SPA（`apps/admin`，Vite + React Router），补齐服务端 worker/installer 引导入口，产出 Docker 多角色镜像、docker-compose、一键安装脚本、GitHub Actions 发布链路与交付文档，最终全仓测试 + 构建通过。

## 二、现状分析（探索结论）

**已完成（Phase A–D）：**
- monorepo（pnpm + turbo）：`packages/shared`、`apps/server`（NestJS 全模块）、`apps/web`（Next.js 全页面）
- 数据库已迁移 PostgreSQL 16（schema/`.env.example`/update-runner 备份命令均已改）
- server 测试 14 项通过、web 构建通过

**缺失/缺口（本次要补）：**

| # | 缺口 | 影响 |
|---|---|---|
| G1 | `main.ts` 对 `ROLE=worker/updater` 跳过启动，但**无独立 worker 入口**；entrypoint 引用的 `dist/scraper/runtime.js` 不存在 | worker 角色无法启动抓取 |
| G2 | 计划 installer 引用 `node dist/bootstrap.js`，**该文件不存在**（seed 在 `src/seed.ts` 导函数） | 一键安装建表+种子失败 |
| G3 | `UpdateController.execute` 在 api 容器内 `execSync(docker compose ...)`，但 compose 未给 server 服务挂 docker.sock | 在线更新执行失败 |
| G4 | 计划文档 Phase E 的 API 契约与实际服务端不符（见附录） | 后台按计划写会调不通 |
| G5 | `apps/admin` 整个应用不存在 | Phase E 全部 |
| G6 | 无 Dockerfile/compose/install.sh/Actions/README/CHANGELOG | Phase F 全部 |
| G7 | `pnpm-workspace.yaml` 含无效 `allowBuilds` 占位块（值为 `set this to true or false`） | 安装告警，顺手清理 |

**已确认可复用的实际服务端契约**（admin 前端必须按其编写，见附录）。

---

## 三、实施步骤

### 步骤 1：server 缺口修复（G1/G2/G7）

**G1 — 新增 `apps/server/src/worker.ts`（worker 角色入口）：**
```ts
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { env } from './env'

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule)
  console.log(`[worker] scraper runtime active v${env.APP_VERSION}`)
  process.on('SIGTERM', async () => { await app.close(); process.exit(0) })
}
bootstrap()
```
- `createApplicationContext` 会触发 `ScraperRuntime.onModuleInit`（其内部已对 `ROLE==='api'` 早退，worker 角色正常起队列）。
- **entrypoint 修正**：`all` 角色只跑 `node dist/main.js`（ScraperRuntime 在 `ROLE!=='api'` 时于 api 进程内起 worker），**禁止** main+worker 双跑（会双重 obliterate 队列、重复派发）。`worker` 角色跑 `node dist/worker.js`。

**G2 — 新增 `apps/server/src/bootstrap.ts`（installer 用）：**
```ts
import { PrismaClient } from '@prisma/client'
import { seed } from './seed'

const prisma = new PrismaClient()
seed(prisma)
  .then(() => prisma.$disconnect())
  .then(() => { console.log('[bootstrap] done'); process.exit(0) })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1) })
```

**G7 — 清理 `pnpm-workspace.yaml`**：删除 `allowBuilds:` 占位块，仅保留 `onlyBuiltDependencies`。

**验证：** `cd apps/server && $env:DATABASE_URL=...; npx tsc --noEmit -p tsconfig.json` 0 错误；`pnpm vitest run` 全绿。
**提交：** `feat(server): worker and bootstrap entries`

### 步骤 2：Phase E 超管后台（apps/admin）

> 全部 UI 硬约束沿用设计文档：无 emoji、无卡片左侧蓝描边、radius 6px、无深紫、仅浅色、响应式（<lg 侧栏收抽屉、表格行式卡片化）。图标一律 Lucide。

**E1 骨架** — 创建：
- `apps/admin/package.json`：react 18.3.1 / react-dom / react-router-dom 6.26 / lucide-react 0.427；dev: typescript 5.5.4、@vitejs/plugin-react 4.3.1、vite 5.4.2、tailwindcss 3.4.10、postcss、autoprefixer、vitest 2.0.5、@types/react(-dom)。scripts：`dev`(vite --port 3001) / `build`(tsc -b && vite build) / `test`(vitest run)
- `vite.config.ts`：`server.proxy: { '/api': 'http://localhost:4000' }`；`tsconfig.json`（extends 根 base，jsx react-jsx，lib dom+ES2022，paths `@/*`→src）；`tailwind.config.ts`（同 web：zinc/emerald tokens、radius 6px、sans/mono 系统字体栈）；`postcss.config.mjs`；`index.html`（root div + `/src/main.tsx`）
- `src/app.css`：同 web `globals.css`（:root tokens + tailwind 指令），不含 tp-enter
- `src/main.tsx`：ReactDOM + BrowserRouter + AppRouter + app.css
- `src/lib/api.ts`：`getToken/setToken/clearToken`（key `tp_admin_token`）；`ApiError(status,message)`；`api<T>(path,init)`：注入 `Authorization: Bearer`，401 → clearToken + `location.href='/login'`，非 2xx → 抛 `ApiError(res.status, body.message)`；额外暴露 `apiRaw`（改密/403 场景需要读 status 与 `body.code`）
- `src/lib/auth.ts`：`mustChange=()=>localStorage.getItem('tp_must_change')==='1'`、`setMustChange(b)`、`clearMustChange()`；`logout()`
- `src/router.tsx`：路由表（/login 独立；Guard 包裹 Shell 的 7 个子路由：/、/products、/products/:id、/sources、/users、/settings、/update；`*`→Navigate /）
- `src/components/guard.tsx`：无 token → `<Navigate to="/login">`；有 token 且 `mustChange()` → `<Navigate to="/login?force=1">`；否则 `<Outlet/>`
- 提交：`feat(admin): vite skeleton with api client and guard`

**E2 登录 + 强制改密** — 创建 `src/pages/login.tsx`：
- 读 `?force=1` 决定初始模式。登录表单：account（admin 邮箱）/password → `POST /api/admin/auth/login`；成功 → `setToken` + `setMustChange(d.mustChangePassword)`，`mustChangePassword` 时原地切改密表单，否则跳 `/`
- 改密表单：currentPassword + newPassword（min 8）+ confirm → `POST /api/admin/auth/change-password`；403（当前密码错误）内联红字；成功 `clearMustChange()` + 跳 `/`
- 提交：`feat(admin): login with forced password change`

**E3 Shell + 仪表盘** — 创建：
- `src/components/ui.tsx`：Button(6 变体)/Badge/Card/Input/Select/Skeleton/Table/Spinner——CSR 场景复制实现（同 web 风格）
- `src/components/shell.tsx`：左侧栏 lg 固定 w-60（运营：仪表盘/商品/数据源/用户；系统：设置/在线更新，Lucide 图标）+ <lg 抽屉（顶栏汉堡）；底栏 `v{version}`（`GET /api/admin/update/check` 的 `current` 缓存 localStorage）；顶条 h-12：面包屑 + 退出（logout → /login）；`<Outlet/>`
- `src/components/update-banner.tsx`：每 10s 轮询 `GET /api/admin/update/status`；`file.status==='running'` → 琥珀横幅 "Update in progress — actions paused"；success/rolled_back → 一次性绿/红 toast
- `src/pages/dashboard.tsx`：`GET /api/admin/dashboard`：KPI 4 格（products/new24h/snapshots24h/failureRate，failureRate>5 用 warning 色）；sources 表（sourceId/status Badge[healthy=success,failing=warning,circuit_open=danger]/consecutiveFailures/lastError 截断）；topMovers 表（title/platform/growthPct 红绿/score）；loading 8 Skeleton；error 内联 Failed+Retry
- 提交：`feat(admin): shell and dashboard`

**E4 商品 + 用户管理** — 创建：
- `src/pages/products.tsx`：工具栏（search 防抖 300ms / platform Select / status Select）→ `GET /api/admin/products`；表列：缩略图 40×60 / title / platform / price / growthPct / score / 状态 Badge（pinned=success、hidden=danger）/ 操作（置顶/取消置顶、隐藏/恢复 → `PUT :id/flags` 后重载）；分页 prev/next + mono `page/total`；<md 行式卡片
- `src/pages/product-detail.tsx`：`GET /api/admin/products/:id`；头部图+标题+元信息+flag 操作；快照表（capturedAt/rank/growthPct/score，倒序 50）；score 列 mini sparkline（40×16 SVG polyline）
- `src/pages/users.tsx`：`GET /api/admin/users?search&page`；列 id/email/createdAt/status/_count.favorites；Disable/Enable → `PUT :id/status`（`<dialog>` 二次确认）
- 提交：`feat(admin): products users management`

**E5 数据源 + 设置** — 创建：
- `src/pages/sources.tsx`：`GET /api/admin/sources`；每源 Card：名称/id/enabled Switch（→ `PUT :id {enabled}`）/intervalMin Input+Save（→ `PUT :id {intervalMin}`）/"Run now"（→ `POST /api/admin/scrape/sources {sourceId}`，按钮 loading）/"Reset circuit"（status 为 circuit_open/failing 时显示 → `POST /api/admin/sources/:id/reset`）
- `src/pages/settings.tsx`：`GET /api/settings` → 分组表单：基础（siteName/domain/contactEmail）、SEO（seoTitleTemplate/seoDescription textarea 计字符 /160）、功能（registrationEnabled Switch）、时区（timezone）；dirty 才可保存 → `PUT /api/settings/admin` 成功绿 toast；另含安全分组：当前管理员改密（复用 change-password）
- 提交：`feat(admin): sources and settings pages`

**E6 在线更新页 + 收口** — 创建 `src/pages/update.tsx`：
- Tab1 更新：`GET /api/admin/update/check` → current/latest/updateAvailable/notes（pre-wrap）；可更新时主按钮 "Update to {latest}" → confirm dialog → `POST /api/admin/update/execute {version:latest}` → 2s 轮询 `GET /api/admin/update/status` 显示 step 进度（pull/backup/restart/verify 四段步序灯）；success 横幅 + 刷新；rolled_back/failed 红字 + 失败原因
- Tab2 历史：`GET /api/admin/update/history` 表（from→to/status/startedAt/finishedAt mono）
- 收口：`pnpm --filter @trendpick/admin build` 0 错误；`pnpm vitest run`（若写了测试）
- 提交：`feat(admin): online update page and finalization`

### 步骤 3：Phase F 部署与交付

**F1 镜像（G1/G3 联动）** — 创建：
- `docker/entrypoint.sh`：按 ROLE 分支。api → `prisma migrate deploy`（RUN_MIGRATIONS=1 时）后 `node dist/main.js`；worker → 迁移后 `node dist/worker.js`；all → 迁移后仅 `node dist/main.js`（worker 内嵌）；updater → `node dist/update-runner.js`；未知 ROLE 报错退出。`set -e`，chmod +x
- `apps/server/Dockerfile`：多阶段 node:20-alpine。build 阶段：corepack enable → 拷贝 workspace/package 文件 → `pnpm install --frozen-lockfile || pnpm install` → 拷 shared + server 源码 → `cd apps/server && pnpm prisma generate && pnpm build`。runtime 阶段：apk add docker-cli curl tzdata；拷 node_modules + dist + prisma + shared + VERSION；`EXPOSE 4000`；`HEALTHCHECK curl -sf http://localhost:4000/api/health`；`ENTRYPOINT ["/entrypoint.sh"]`
- `apps/web/Dockerfile`：build 同 server（build 输出 standalone）。runtime：`COPY .next/standalone ./`、`.next/static → ./apps/web/.next/static`、public 可选；`ENV PORT=3000 HOSTNAME=0.0.0.0`；`CMD ["node","apps/web/server.js"]`（若结构不同则 `server.js` 兜底）
- `apps/admin/Dockerfile` + `apps/admin/nginx.conf`：build 阶段 vite build；runtime nginx:1.27-alpine，`location /api/ { proxy_pass http://server:4000/api/; }`、`location / { try_files $uri $uri/ /index.html; }`，gzip on
- 提交：`build: multi-role dockerfiles`

**F2 compose + 环境样例** — 创建根目录 `docker-compose.yml` + `.env.example`：
- 服务：`postgres`（postgres:16-alpine，`POSTGRES_USER/PASSWORD/DB`，卷 `postgres_data`，healthcheck `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB`）；`redis`（redis:7-alpine）；`server`（ROLE=api、RUN_MIGRATIONS=1、**挂 `/var/run/docker.sock` + `APP_DIR` 到 /opt/trendpick**（G3 修复，执行在线更新需 host docker）+ `DATABASE_URL` 由 `POSTGRES_*` 组装）；`worker`（ROLE=worker、RUN_MIGRATIONS=0）；`web`（API_INTERNAL_URL/API_PROXY_URL=http://server:4000、SITE_URL）；`admin`（nginx:80）；`updater`（profile: update，挂 docker.sock + APP_DIR + update_status 卷，ROLE=updater）；`installer`（profile: install，entrypoint `npx prisma migrate deploy && node dist/bootstrap.js && echo done`）
- `.env.example`：TAG/IMAGE_PREFIX/SITE_URL/POSTGRES_HOST|PORT|DB|USER|PASSWORD/REDIS_HOST|PORT/JWT_SECRET/ADMIN_INITIAL_PASSWORD/GITHUB_REPO|TOKEN/APP_DIR/UPDATE_STATUS_FILE/API_INTERNAL_URL/API_PROXY_URL
- 提交：`build: compose stack with installer and updater profiles`

**F3 install.sh 一键安装** — 创建根目录 `install.sh`（POSIX sh，兼容 Ubuntu/Debian/CentOS/宝塔）：
- `set -eu`；`--domain` 必填（`--dir`/`--prefix`/`--cn` 可选）
- 探测/安装 docker（get.docker.com，--cn 走 aliyun + registry mirror）；探测 compose v2（降级 v1）
- `.env` 已存在则保留（升级场景）；否则生成随机 `POSTGRES_PASSWORD`/`JWT_SECRET`（openssl rand 回退 /dev/urandom）
- 下载 compose（raw.githubusercontent，--cn 加 ghproxy）→ `docker compose --profile install run --rm installer` → `up -d postgres redis server worker web admin`
- 轮询 `http://127.0.0.1:4000/api/health` 120s；输出摘要（站点/后台地址、admin/admin123 提示、.env 位置、常用命令）
- `sh -n install.sh` 语法校验；提交：`feat: one-click install script`

**F4 GitHub Actions** — 创建 `.github/workflows/ci.yml`、`release.yml`：
- ci：push/PR 到 main/dev → checkout + pnpm/action-setup(v8) + setup-node(20, cache pnpm) → `pnpm install --frozen-lockfile` → `pnpm -r test` → `pnpm -r build`
- release：tag `v*` → 登录 GHCR → 构建推送 3 镜像（server/web/admin，含 `:vX` 与 `:latest`）→ `gh release create`（changelog 取 CHANGELOG.md 对应段）
- 提交：`ci: build test release pipelines`

**F5 文档 + CHANGELOG** — 创建：
- `README.md`：简介/功能/技术栈表/快速开始（一键命令 + 手动 compose 两路径）/环境变量表/在线更新说明/FAQ（首启 15 分钟出数据、PostgreSQL 16、防火墙端口、域名反代示例）/宝塔教程链接/License，无 emoji
- `CHANGELOG.md`：`## v1.0.0` init 段
- `docs/deploy-baota.md`：宝塔 Docker 部署教程（装 Docker 管理器 → SSH 跑 install.sh → 添加站点反代 3000/3001 → SSL → 首登改密 → 升级/回滚/常见问题）
- 提交：`docs: readme changelog baota guide`

**F6 终验**：见"验证步骤"。

---

## 四、API 契约附录（admin 必须按此编写——已对照实际服务端源码）

| 功能 | 方法与路径 | 请求/响应要点 |
|---|---|---|
| 登录 | `POST /api/admin/auth/login` | body `{account,password}`（account=管理员邮箱，非必填字段名 `email`）→ `{token,mustChangePassword}` |
| 改密 | `POST /api/admin/auth/change-password` | body `{currentPassword,newPassword}`（newPassword min 8）→ `{ok}` |
| 我的信息 | `GET /api/admin/auth/profile` | （**非** `/me`）→ `{id,email,mustChangePassword}` |
| 仪表盘 | `GET /api/admin/dashboard` | → `{kpis:{products,new24h,snapshots24h,activeUsers,favorites,failureRate}, sources:[{sourceId,status,consecutiveFailures,lastSuccessAt,lastFailureAt,lastError}], topMovers:[{title,platform,growthPct,score}], lastSyncAt, version, updating}`（字段名 `sources`，**非** `sourceHealth`） |
| 商品列表 | `GET /api/admin/products?search&platform&status&page` | status∈all/normal/pinned/hidden → `{items,total,page,pageSize}` |
| 商品 flags | `PUT /api/admin/products/:id/flags` | body `{pinned?,hidden?}` |
| 商品详情 | `GET /api/admin/products/:id` | 含 `snapshots[]`（倒序 50） |
| 数据源列表 | `GET /api/admin/sources` | 含各源 config + health |
| 数据源更新 | `PUT /api/admin/sources/:id` | body `{enabled?,intervalMin?,countries?,categories?}` |
| 熔断重置 | `POST /api/admin/sources/:id/reset` | （**非** `/run`；"立即抓取"用下行） |
| 立即抓取 | `POST /api/admin/scrape/sources` | body `{sourceId}` |
| 清理 | `POST /api/admin/scrape/cleanup` | |
| 设置读取 | `GET /api/settings` | 公开；字段见 `SiteSettings`（siteName/domain/timezone/languages/defaultIntervalMin/seoTitleTemplate/seoDescription/robotsEnabled/registrationEnabled/contactEmail） |
| 设置保存 | `PUT /api/settings/admin` | body：上述任意字段的 Partial（**非** `/api/admin/settings`） |
| 用户列表 | `GET /api/admin/users?search&page` | → 数组（含 `_count.favorites`），无分页元数据 |
| 用户状态 | `PUT /api/admin/users/:id/status` | body `{status:'active'\|'disabled'}` |
| 更新检查 | `GET /api/admin/update/check` | → `{current,latest,updateAvailable,notes,url}` |
| 更新状态 | `GET /api/admin/update/status` | → `{file:UpdateStatus\|null, db}`；`file.step∈pull/backup/restart/verify` |
| 更新历史 | `GET /api/admin/update/history` | 数组 |
| 执行更新 | `POST /api/admin/update/execute` | body `{version}` |

**统一规则：** 全部 admin 接口带 `Authorization: Bearer`；`401` → 清 token 跳登录；`403` body `{code:'PASSWORD_CHANGE_REQUIRED'}`（首登改密前所有非 auth 接口）→ 跳 `?force=1` 改密；登录失败/校验失败 body `{message}`（`UnauthorizedException`/`ForbiddenException` 结构化）。

---

## 五、假设与决策

1. **后台独立部署**：按设计文档/实施计划，admin 为独立 Vite SPA + 独立端口 3001 + nginx 镜像，不走前台合并。
2. **API 契约以实际代码为准**：计划文档中 `/me`、`/admin/settings`、`/sources/:id/run`、`sourceHealth[]` 等表述作废，按附录实现。
3. **worker 入口**：新增 `src/worker.ts`（应用上下文模式）；`all` 角色只跑 main.js（ScraperRuntime 在 api 进程内内嵌 worker），避免双队列。
4. **在线更新**：`server` 容器挂载 docker.sock（G3），否则 `execute` 无法在 api 容器内执行 compose。
5. **installer**：新增 `src/bootstrap.ts` 供 install 镜像调用（G2）。
6. **本地无 Docker**：镜像构建链由 `pnpm -r build` 保证；Docker 实际构建由 CI 首跑验证（F4 发布流水线）。
7. **PostgreSQL**：镜像固定 `postgres:16-alpine`；备份用 `pg_dump`（update-runner 已改）。
8. 沿用既有提交约定：`git -c user.name="admin" -c user.email="admin@local" commit`。

---

## 六、验证步骤

1. `cd apps/server && $env:DATABASE_URL=... ; npx tsc --noEmit -p tsconfig.json` → 0 错误；`pnpm vitest run` → 全绿
2. `cd apps/web && pnpm build` → 成功（回归）
3. `cd apps/admin && pnpm build` → tsc + vite 0 错误
4. 根目录 `pnpm -r test` 与 `pnpm -r build` → 全绿（含新 admin）
5. `sh -n install.sh` → 语法通过（若本机有 WSL/git-bash 的 sh）
6. `docker compose config`（若本机有 Docker）校验 compose 语法；无 Docker 时以配置审阅 + CI 为准
7. 手动冒烟（可选，需本地起 Redis+Postgres）：`ROLE=worker` 起 worker 观察 tick 队列日志；`GET /api/admin/dashboard` 带 token 返回结构符合附录
