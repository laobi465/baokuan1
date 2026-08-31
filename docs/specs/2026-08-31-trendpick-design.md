# TrendPick 设计文档（项目名暂定，可再议）

> 海外爆款商品实时选品平台 —— 面向自运营 + 开源部署
> 日期：2026-08-31 · 状态：已定稿（用户已确认）

## 0. 项目定位

一个展示海外（TikTok Shop + Amazon）实时爆款商品的选品平台，数据分钟级自动替换更新，供自己与其他电商运营者选品参考。

- **运营模式**：自己运营 + 开源供他人部署
- **目标市场**：海外（英文为主，多语言可切换）
- **商业化**：首期免费，数据层预留订阅字段

## 1. 核心决策记录

| 决策项 | 结论 |
|---|---|
| 语言 | TypeScript 全栈 |
| 前台 | Next.js 14（App Router，SSR/ISR，海外 SEO 硬要求） |
| 超管后台 | Vite + React SPA（shadcn/ui，无 SEO 需求） |
| 后端 | NestJS（REST API + Worker 抓取角色，同一镜像） |
| ORM | Prisma（PostgreSQL 16） |
| 队列/调度 | BullMQ + Redis 7 |
| 组件库 | shadcn/ui（web/admin 共用） |
| 数据库 | PostgreSQL 16（容器固定镜像版本） |
| 缓存/队列 | Redis 7 |
| 包管理 | pnpm + Turborepo monorepo |
| 数据源 | 平台官方免费公开榜单（零费用、无需 API Key） |
| 更新节奏 | 15 分钟默认轮询，后台可调 5-120 分钟 |
| 数据保留 | 商品快照 90 天滚动清理 |
| 初始超管 | admin / admin123，首次登录强制改密 |
| 部署 | 宝塔面板 Docker 为主 + SSH 一键命令（零交互全自动） |
| 在线更新 | 超管后台拉取 GHCR 镜像 + GitHub Releases 版本 |
| 已明确排除 | MCP 接入、Web 安装向导（均不做） |

## 2. 架构总览

```
                 宝塔 Nginx（SSL / 反代，面板自带）
                        │
        ┌───────────────┴────────────────┐
        ▸ :3000 前台                  ▸ :4000 API
   Next.js (SSR/ISR)                NestJS
        │                     ┌────────┴────────┐
        │                  REST API         BullMQ Worker
        │                     │             （抓取 TikTok CC
        ▼                     │              / Amazon 榜单）
   访客/注册用户 ←── JWT ──────┘                  │
                                          ┌────┬┴────┐
                                       PostgreSQL 16  Redis 7
                                       (数据)   (队列/缓存)
```

- **同一后端镜像，两种启动角色**（环境变量 `ROLE=api|worker` 切换）：
  - 默认 docker-compose 起 `api` + `worker` 两个容器（抓取高峰不影响 API 响应）
  - `--lite` 模式合并为单容器（角色 `api+worker`），适配 1核2G 小机器
- 抓取链路：Worker 定时轮询公开榜单 → 统一入内部商品模型 → 重算热度分 → 前台榜单自动替换

## 3. 数据源（全部免费）

| 数据源 | 性质 | 提供内容 |
|---|---|---|
| TikTok Creative Center — Top Products | 官方公开接口 | 按国家/类目/时间窗(7/30/120d)热门带货商品：曝光、CTR、转化率、广告数、增长趋势 |
| Amazon Movers & Shakers | 官方公开榜单页 | 24 小时销量增长榜（核心"爆款雷达"） |
| Amazon Best Sellers / New Releases / Most Wished For | 官方公开榜单页 | 类目销量榜/新品榜/心愿单榜，交叉验证 |

TikTok 内容爆款 + Amazon 销量增长互相印证，形成选品闭环。

**风险对策：**
- 数据源插件化架构：每源独立 adapter，新增源不改核心；单源失效不拖垮全站
- 严格限速 + 随机间隔 + 失败退避重试
- 健康监控：连续失败自动熔断，后台仪表盘告警展示

## 4. 仓库结构

```
trendpick/
├─ apps/
│  ├─ web/        # 前台 Next.js 14（App Router、next-intl、ISR）
│  ├─ admin/      # 超管后台 Vite React SPA
│  └─ server/     # NestJS（api/worker 角色，Prisma、BullMQ）
├─ packages/
│  ├─ shared/     # 共享 TS 类型、常量、zod schema
│  └─ ui/         # shadcn/ui 组件（web/admin 共用）
├─ deploy/        # install.sh、docker-compose.yml、宝塔教程文档
├─ .github/       # Actions：构建镜像 → GHCR → Release
└─ docs/specs/    # 设计文档
```

## 5. 数据模型

| 表 | 职责 |
|---|---|
| `product` | 商品主体：平台、标题、slug、图、价格、国家、类目、原链、热度分、首见/最近抓取时间 |
| `product_snapshot` | 时序快照：来源、排名、指标 JSON（CTR/转化/曝光/增长），90 天滚动清理 |
| `user` | 注册用户（邮箱+密码，预留订阅/角色字段） |
| `admin` | 超管（初始 admin/admin123，首登强制改密标记） |
| `favorite` / `saved_filter` | 收藏、保存的筛选器（注册解锁） |
| `source_config` / `source_health` | 数据源启停/频率/国家类目配置；健康与熔断状态 |
| `setting` | 站点配置（域名/名称/SEO TDK/时区/语言开关，后台可视化编辑） |
| `update_log` | 在线更新历史（版本、结果、回滚记录） |

**统一热度算法**：`score = f(各源排名, 增长率, 抓取频次)` 加权合成，驱动全站榜单排序，实现跨平台可比。

## 6. 前台（apps/web）

- **首页**：Top 综合榜单 + 卡片流混合；筛选：平台/国家/类目/时间窗/价格区间/最低增长率
- **商品详情页** `/product/{slug}`：大图、价格、原平台购买链接、热度趋势、增长指标；每商品一个 SEO 落地页（ISR 增量再渲染）
- **用户体系**：游客可看全部商品（SEO 优先）；注册解锁收藏、保存筛选器；预留订阅
- **响应式**：移动端单列瀑布、桌面多列
- **语言**：默认英文，next-intl 多语言可切换（预留 hreflang）
- 不含 MCP 相关页面

## 7. 超管后台（apps/admin）

**首次登录**：admin/admin123 → 强制修改密码 → 进入后台。

**站点设置模块（核心，可视化配置、实时生效无需重启）：**
- 站点域名 / 站点名称（驱动 sitemap、canonical、JSON-LD 链接生成）
- SEO TDK 全局配置
- 抓取源启停 / 频率(5-120min) / 覆盖国家与类目
- 时区、语言开关
- SMTP（预留，注册邮箱验证用）

**常规模块：**
- 仪表盘：数据源健康、抓取状态/最近结果、商品总量趋势
- 商品管理：置顶/隐藏/手动刷新单个商品
- 用户管理：列表、禁用
- 在线更新：检测 GitHub Release 新版本 → 比对当前版本 → 备份数据库 → 拉取 GHCR 新镜像 → 自动数据库迁移 → 滚动重启 → 写入更新日志；失败自动回滚旧镜像

## 8. 部署体系

### 8.1 SSH 一键安装（零交互全自动）

```
curl -fsSL https://raw.githubusercontent.com/{owner}/trendpick/main/deploy/install.sh | bash
```

**兼容性与稳定性设计：**
- 无 Docker → 自动走 get.docker.com 官方脚本安装
- 自动适配 `docker compose` v2 / `docker-compose` v1
- PostgreSQL/Redis/JWT 等密钥全部自动生成强随机值写入 `.env`
- 初始超管固定 admin/admin123
- 幂等可重跑：数据卷永不删除，重复执行视为升级场景
- GHCR 拉取失败 → 提示镜像加速备选（照顾国内服务器）
- 支持全参数非交互模式（`--domain --port` 等，CI/批量部署友好）
- 完成输出：前台地址（IP:端口）、后台地址、初始账号、`.env` 位置

### 8.2 发布流水线

GitHub Actions：打 tag → 构建多架构镜像（amd64/arm64）→ 推 GHCR（版本号与 Release 对应）→ 自动创建 Release（版本号 + changelog）。

生产分支 main（发版），开发分支 dev；Next.js 构建产物打进镜像，服务器零构建。

### 8.3 宝塔面板部署教程（随仓库 docs 提供）

面板安装 → Docker 管理 → 反代站点 → SSL 签发 → 日常运维（备份/升级/回滚），图文面向小白。

> 说明：Nginx 反代的域名绑定需用户在宝塔面板操作（服务器层，应用无法代劳）；后台"站点域名"配置仅影响应用自身产出的 SEO 链接、sitemap 等。

## 9. SEO 体系（面向海外）

- Next.js App Router + ISR：商品页服务端渲染、语义化 URL `/product/{slug}`
- 自动 `sitemap.xml` + `robots.txt`
- 商品页 JSON-LD `Product` 结构化数据
- next-intl 多语言路由，预留 `hreflang`

## 10. UI 规范（硬约束）

- 全端（前台+后台）**不使用 emoji**
- **不使用卡片左侧蓝色描边**
- **小圆角**：`--radius: 6px` 量级，覆盖 shadcn/ui 变量
- shadcn/ui 默认中性色系，无深紫色
- 全端响应式断点体系

## 11. 风险与对策

| 风险 | 对策 |
|---|---|
| 免费公开源接口变动/反爬 | 插件化数据源、限速+熔断、后台健康告警、单源失效不影响全站 |
| PostgreSQL 大版本升级 | 固定 postgres:16 镜像；升级走在线更新（更新前 pg_dump 备份 + 失败自动回滚旧镜像） |
| 在线更新失败 | 更新前自动备份数据库；失败自动回滚旧镜像 tag |
| 小内存机器 OOM | `--lite` 单容器模式；构建产物镜像化，服务器零构建 |
| 开源部署后默认口令被扫 | admin/admin123 仅初始值，首次登录强制修改 |

## 12. 里程碑（P0 → P1 → P2）

- **P0（可自用）**：monorepo 脚手架、抓取 Worker + 双源接入、商品模型与热度分、前台榜单/详情页（SSR+SEO 基础）、超管登录 + 站点设置、Docker 镜像与一键安装
- **P1（可开源）**：用户注册/收藏/筛选器、后台完整管理、在线更新、sitemap/JSON-LD 完整化、i18n 切换、宝塔教程、GitHub Actions 发布链路
- **P2（增强）**：订阅付费字段启用、更多数据源插件、告警通知、性能优化
