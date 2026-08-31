# TrendPick 页面设计文档

> 配套文档：[2026-08-31-trendpick-design.md](./2026-08-31-trendpick-design.md)（产品与架构设计）
> 日期：2026-08-31 · 状态：待用户确认

## 0. UX 决策简报

### 0.1 前台（apps/web）

```
UX decision brief
- Job: 电商运营者快速扫视今日海外爆款，筛选定位，进详情验证，收藏备选
- User mode: 回访型高频用户（选品是日常工作），游客首访可完整浏览
- Frequency/risk: 每日高频；低风险（浏览+收藏）
- Pattern: 数据密集列表 + 筛选器 + 主从下钻（榜单 → 详情页）
- Primary action: 浏览（无强制 CTA）；详情页主动作 = 外链购买验证 + 收藏
- Secondary actions: 筛选、收藏、注册解锁、语言切换
- Core path: 进首页 → 扫榜单/调筛选 → 点卡片 → 详情看指标与趋势 → 收藏或跳原平台
- Recovery path: 数据源延迟/失败 → stale 标记 + 旧数据降级展示 + 内联重试
- Required states: empty(首同步)、loading(骨架)、partial(单源熔断)、error(重试)、
  permission(游客收藏→登录引导)、success(收藏toast)、stale(数据时间戳)
- Handoff constraints: SEO 优先（游客全量可见、SSR/ISR）；数据密度高于浏览舒适度；
  单屏信息量优先于视觉留白
```

### 0.2 超管后台（apps/admin）

```
UX decision brief
- Job: 站长监控数据源健康、调整抓取配置、管理商品/用户、执行在线更新
- User mode: 管理员（单人），偶尔到每日
- Frequency/risk: 中频；中高风险（在线更新涉及迁移与回滚）
- Pattern: 运营仪表盘（优先级堆叠 + 下钻）+ 搜索式分组设置
- Primary action: 每屏一个（仪表盘=处置告警；更新页=执行更新）
- Core path: 登录 → 强制改密(首次) → 仪表盘扫告警 → 下钻处理
- Recovery path: 更新失败自动回滚旧镜像 + 重试 + 日志下载；源熔断一键恢复
- Required states: empty(无数据/无用户)、loading、error、permission(403)、
  success、long-running(更新进度分步+全局横幅+断线恢复)
- Handoff constraints: 扫视速度优先；危险操作（更新/禁用）确认+分离+可撤销；
  状态可见性高于装饰
```

## 1. 设计方向与设计系统

### 1.1 方向声明

**工业单色 / 技术克制**（dev-tool 质感，参照 resend / railway 的克制路线）：近黑主色 + 单一 emerald 强调 + mono 数据字体 + 数据密集布局。无氛围渐变、无装饰性动效、无营销页留白节奏。产品气质 = "精密仪器"而非"营销落地页"。

### 1.2 硬约束（用户指定，全端生效）

| 约束 | 执行 |
|---|---|
| 不使用 emoji | 图标一律 Lucide；空态/告警/按钮均不用 emoji |
| 不使用卡片左侧蓝色描边 | 卡片用 1px 全周 zinc-200 边框，无左侧色条 |
| 小圆角 | 全局 `--radius: 6px`（Dialog 8px），禁 `rounded-2xl` |
| 无深紫 | 色板不含紫色系 |
| 响应式 | 全端断点体系见 1.6 |
| 仅浅色 | 不输出 dark token，`<html>` 不加 dark 类 |

### 1.3 色彩 token（浅色，映射 shadcn CSS 变量）

| Token | 值 | 用途 |
|---|---|---|
| `--background` | `#FAFAF9`（暖白，非纯白） | 页面底色 |
| `--foreground` | `#18181B` | 正文/标题 |
| `--primary` | `#18181B` | 主按钮（近黑） |
| `--primary-foreground` | `#FAFAF9` | 主按钮文字 |
| `--muted` | `#F4F4F5` | 次级底/表头 |
| `--muted-foreground` | `#71717A` | 辅助文字 |
| `--border` | `#E4E4E7` | 1px 边框/分隔线 |
| `--accent`(emerald) | `#059669`（hover `#047857`） | 强调：CTA 次级、排名徽标、正增长、链接 |
| emerald soft | `#ECFDF5` | 增长率正值的浅底、NEW 角标底 |
| `--destructive` | `#DC2626` | 负增长、删除、失败 |
| warning/stale | `#D97706` | 熔断/stale 时间戳 |

语义色规则：emerald 仅表"正/强调"，red 仅表"负/危险"，amber 仅表"延迟/降级"。单一强调色原则保留（红/琥珀是数据语义，不做装饰用）。

对比度：emerald 文字在浅底一律用 `#047857`（AA 4.6:1）；`#059669` 仅用于 18px 以上或非文字图形。

### 1.4 字体体系（next/font 自托管，subset latin，swap）

| 角色 | 字体 | 说明 |
|---|---|---|
| UI 主字体 | **Instrument Sans** | 标题/正文/按钮（非 Inter/Space Grotesk 的几何 grotesk） |
| 数据字体 | **JetBrains Mono** | 价格、排名、增长率、时间戳、指标、KPI（tabular-nums 对齐） |

字号阶（前台）：

| 级别 | 值 | 用途 |
|---|---|---|
| H1 | 32/40 semibold | 页面标题（详情页商品名） |
| H2 | 24/32 semibold | 区块标题 |
| 卡片标题 | 15/20 medium，2 行截断 | 商品卡 |
| 正文 | 14/20 | 说明文字 |
| 辅助 | 12/16 mono | 元信息（平台、时间、国家） |
| eyebrow | 11/16 mono uppercase tracking 0.08em | 区块顶标签 |

后台正文 14，表格 13/20（mono 用于数字列）。

### 1.5 间距与密度（数据密集型）

- 商品卡：padding 12px，图 2:3 比例固定（防 CLS），gap 16px
- 榜单表格行高：44px
- 后台表格 cell：py 8px
- 区块纵向间距：32px（非营销页的 80px 大留白节奏）
- 边框：1px `--border`，实线，无阴影堆叠；悬浮卡片仅 `border` 加深 + 2px y 位移

### 1.6 断点与响应式规则

Tailwind 默认断点：sm 640 / md 768 / lg 1024 / xl 1280。

| 区域 | <md 手机 | md-lg 平板 | ≥lg 桌面 |
|---|---|---|---|
| 前台商品网格 | 1 列 | 2 列 | 3-4 列（xl 4） |
| 前台筛选器 | 抽屉（Sheet，Filter 按钮） | 抽屉 | Header 内联 |
| 后台侧边栏 | 抽屉 + 顶栏汉堡 | 抽屉 | 固定 240px |
| 后台数据表 | 行式卡片化（隐藏次要列，保留图+标题+状态+操作） | 容器内横滚 | 全列 |
| 指标网格 | 2×2 | 4 列 | 4 列 |
| 趋势图 | 全宽 160px 高 | 同 | 同 |

原则：表格/筛选/长标签在自身容器内换行、折叠或滚动，页面级不允许横向溢出。

## 2. 全局布局框架

### 2.1 前台 Shell

```
┌─────────────────────────────────────────────────────────┐
│ [T] trendpick   (平台)(国家)(类目)(时间窗)   (语言)(登录) │ Header 粘性 h56
├─────────────────────────────────────────────────────────┤
│                       页面内容                           │ max-w-1280 mx-auto
├─────────────────────────────────────────────────────────┤
│ trendpick · About · Privacy · Terms · Sitemap   (c)2026 │ Footer
└─────────────────────────────────────────────────────────┘
```

- Logo：文字标 + emerald 6px 方块符号（唯一品牌图形，无 emoji）
- 语言切换：Select，存 cookie，URL 前缀 `/[locale]`
- 登录态：头像下拉（收藏/账号/退出）；游客显示 Log in（黑描边）+ Sign up（黑实底）

### 2.2 后台 Shell

```
┌──────────┬──────────────────────────────────────────────┐
│ (T) Admin │ 顶条: 面包屑            (版本 v1.2.0)(管理员) │ h48
│──────────│──────────────────────────────────────────────│
│ 仪表盘    │                                              │
│ 商品      │                                              │
│ 数据源    │              内容区 p24                       │
│ 用户      │                                              │
│ 设置      │                                              │
│ 在线更新  │                                              │
│──────────│                                              │
│ v1.2.0   │                                              │
└──────────┴──────────────────────────────────────────────┘
```

- 侧边栏分组：运营（仪表盘/商品/数据源/用户）、系统（设置/在线更新）
- 更新运行中：内容区顶部全局琥珀横幅 "Update in progress — actions paused"，所有页可见
- 移动端：侧栏收抽屉，底内容区全宽

## 3. 页面清单与路由表

### 3.1 前台（Next.js App Router）

| 路由 | 页面 | SEO | 阶段 |
|---|---|---|---|
| `/[locale]` | 首页榜单 | SSR/ISR，收录 | P0 |
| `/[locale]/product/[slug]` | 商品详情 | SSR/ISR，收录，JSON-LD | P0 |
| `/[locale]/login` / `/register` | 登录/注册 | noindex | P1 |
| `/[locale]/favorites` | 我的收藏 | noindex（登录态） | P1 |
| `/[locale]/account` | 个人中心（改密/语言） | noindex | P1 |
| `/[locale]/legal/privacy` / `terms` | 法务页 | 静态收录（海外信任信号） | P1 |
| `sitemap.xml` / `robots.txt` | 自动生成 | — | P1 |
| `*` | 404 | — | P0 |

### 3.2 超管后台（Vite SPA）

| 路由 | 页面 | 阶段 |
|---|---|---|
| `/login` | 登录（含强制改密步骤） | P0 |
| `/` | 仪表盘 | P0 |
| `/products` | 商品管理 | P0 |
| `/products/[id]` | 商品详情（快照历史） | P1 |
| `/sources` | 数据源管理 | P0 |
| `/users` | 用户管理 | P1 |
| `/settings` | 站点设置 | P0 |
| `/update` | 在线更新（含更新历史 tab） | P1 |

## 4. 前台页面设计

### 4.1 首页 `/[locale]`

```
┌────────────────────────────────────────────────────────┐
│ Trending Products                                       │
│ Data as of 14:32 UTC                                   │
├─────────┬─────────┬─────────┬─────────┤
│ #1 [img] │ #2 [img] │ #3 [img] │ #4 [img] │  榜单卡片
│ NEW      │         │         │         │
│ 标题2行   │  ...    │  ...    │  ...    │
│ $12.99   │         │         │         │  价格 mono
│ +312%    │         │         │         │  正增长 emerald
│ tiktok·US│         │         │         │  平台/国家 mono 11
│ score 92 │         │         │         │  热度分徽标
├─────────┴─────────┴─────────┴─────────┤
│              Load more / 分页                          │
├────────────────────────────────────────┤
│ Top risers (24h)  ─ 横向滚动 5 卡                       │
└────────────────────────────────────────┘
```

区块与交互：
- **榜单头**：H2 "Trending Products" + mono 更新时间戳；源延迟时时间戳转琥珀色 + hover tooltip "Amazon source delayed, showing last synced data"
- **商品卡**：结构 = 图（2:3 固定比例，next/image，alt=商品标题）+ 排名角标（mono 大数字，左上）+ NEW 角标（上架<24h，emerald-50 底 mono 文字）+ 标题 2 行 + 价格 + 增长率 + 平台/国家 + 热度分小徽标；整卡为链接，hover 边框加深；右上收藏星标（游客点击弹登录 Dialog）
- **实时替换反馈**：每轮抓取后新入榜行 150ms 淡入 + 单次亮度脉冲；已存在行仅数据数字更新（tabular-nums 不跳版）
- **筛选器**：平台 Segmented（All/TikTok/Amazon）、国家 Select、类目 Select、时间窗 Segmented（7d/30d/120d）；URL query 同步（`?platform=tiktok&window=7d`，SEO 可索引筛选组合）
- **Top risers**：24h 增长率 Top5 横滑卡带，移动端可横滑

状态：
- **empty**（部署首日无数据）：区块化空态 = 图标(Database) + "First sync in progress" + "New products appear within 15 minutes of installation" + 骨架占位
- **loading**：卡片骨架（同 2:3 比例网格）
- **partial**：单平台源熔断 → 筛选到该平台时顶部细条提示，其余平台正常
- **error**：接口失败 → 区域内联 "Failed to load" + Retry 按钮
- **permission**：游客收藏 → Dialog "Save favorites" + Log in / Create account

### 4.2 商品详情 `/[locale]/product/[slug]`

```
┌──────────────────────────────────────────────────┐
│ Home / TikTok / Beauty / {product}    breadcrumb │
├──────────────────┬──────────────────────────────┤
│                  │ {H1 标题}                     │
│   [主图 2:3]      │ $12.99      #3 in Movers     │
│   点击放大 Lightbox│ (tiktok)(US)(Beauty) chips   │
│                  │ +312% 7d growth   大号 mono   │
│                  │ [View on TikTok]  黑实底主按钮 │
│                  │ [☆ Add to favorites] 描边次按钮│
├──────────────────┴──────────────────────────────┤
│ 指标网格 2×2/4列: 曝光 · CTR · 转化率 · 广告数     │ mono 数值+小标签
├──────────────────────────────────────────────────┤
│ Popularity trend · 30d                           │
│ [sparkline SVG: emerald 主线 + zinc 基线]         │
├──────────────────────────────────────────────────┤
│ Related in Beauty  ─ 6 卡                        │
└──────────────────────────────────────────────────┘
```

- H1 唯一 = 商品标题；指标值 mono 20px；增长率为负时红色
- 主按钮跳原平台（`rel="nofollow noopener"` 新窗口）；次按钮收藏
- JSON-LD `Product`（name/image/offers.price）；OG 图 = 商品主图；canonical 自指
- ISR：每轮抓取后 revalidate 该 slug

状态：
- **商品已下架/隐藏**：410 页 "No longer tracked" + 保留相关商品推荐（保 SEO 流量不浪费）
- **partial**：无历史快照时趋势区显示 "Trend data pending first sync"

### 4.3 登录 / 注册

居中 380px 卡：标题 mono eyebrow + H2；字段 email/password（注册加确认 + 密码强度条）；错误内联字段下方（红 12px）；提交按钮黑实底全宽。无第三方登录。注册成功直接登入跳收藏页空态引导。

### 4.4 收藏 `/[locale]/favorites`

左侧（lg+）保存的筛选器列表（chips 可点选 = 应用到网格 + 可删除），主体复用首页卡片网格。empty："No favorites yet" + "Browse trending products" 按钮跳首页。游客访问重定向登录。

### 4.5 法务页 / 404

法务页静态 MDX 渲染，标题 + 正文排版（H2 分节）。404：大号 mono "404" + 一句说明 + 回首页按钮。

## 5. 超管后台页面设计

### 5.1 登录与强制改密 `/login`

登录卡（居中，后台无 SEO）：logo + email/password + 黑按钮。
首次登录（admin/admin123）后进入**全屏改密步骤**：三字段（当前密码/新密码/确认），强度条 + 校验规则 inline；完成后写 flag 进仪表盘。改密前所有 API 返回 403 引导回此步。

### 5.2 仪表盘 `/`

```
┌──────────────────────────────────────────────────┐
│ (琥珀) 1 source failing — TikTok CC · [Review]    │ 告警优先堆叠
├─────────┬─────────┬─────────┬─────────┤
│ 12,480  │ 5/6     │ 98.2%   │ 14:32   │ KPI 行 mono 24px
│ tracked │ sources │ success │ last run│ + 12px mono 标签
├─────────┴─────────┴─────────┴─────────┤
│ Sync timeline · last 24h                          │
│ [每轮一行: 时间·源·结果·耗时 · 失败行展开错误详情]   │
├──────────────────────────────────────────────────┤
│ Source health                                     │
│ [表: 源/状态/最近成功/连续失败/延迟/操作(重试)]      │
├──────────────────────────────────────────────────┤
│ Tracked products · 7d  [柱状图 zinc, hover emerald]│
└──────────────────────────────────────────────────┘
```

- 告警条置顶（源熔断 / 新版本可用两类，琥珀/中性底）
- KPI 数字 tabular mono；"last run" 为相对时间（3m ago）
- 同步时间线：失败行可展开错误信息（mono 日志样式）
- 无告警时该区域不占位（正常态即无条）

### 5.3 商品管理 `/products`

工具栏：搜索框（标题）+ 平台/状态 Select + 重置。表列：缩略图(40px)/标题(+平台国家 mono)/热度分(mono)/24h 增长(红绿)/状态(正常·置顶·隐藏)/最近更新/操作。行操作下拉：置顶、隐藏（可撤销 toast "Undo"，5s）、手动刷新（入队 + toast 排队反馈）。移动端行式卡片。

### 5.4 商品详情（后台）`/products/[id]`

复用前台详情数据 + 管理区：快照历史表（时间/源/排名/指标 JSON 展开）、操作按钮（置顶/隐藏/刷新）、原始链接。

### 5.5 数据源管理 `/sources`

每源一个设置卡组（非表格，字段多）：

```
┌ TikTok Creative Center ──────────────── [启用 Switch] ┐
│ 状态: (绿点) Active · last success 14:32 · 延迟 2.1s   │
│ Frequency  [15] min (5-120, number + slider)          │
│ Countries  [US][GB][DE] + (多选 chips)                │
│ Categories [Beauty][Home] + (多选 chips)              │
│ 连续失败 3 次时自动熔断 (帮助文案)                      │
│                              [Reset circuit] [Save]   │
└──────────────────────────────────────────────────────┘
```

- 熔断态：卡组边框琥珀 + 状态行 "Circuit open — 12 failures" + Reset 按钮（emerald 描边）
- 保存 = 主动作，字段校验 inline（频率范围 5-120）；成功 toast "Saved — applies on next cycle"

### 5.6 用户管理 `/users`

表：邮箱/注册时间(mono)/收藏数/状态(正常·禁用)/操作。禁用 = 危险操作（确认 Dialog 说明影响 + 按钮 red）。搜索按邮箱。empty："No users yet"。

### 5.7 站点设置 `/settings`

搜索式分组：左侧锚点导航（General / SEO / Crawling / Language / SMTP），右侧分组表单。

- General：站点名称、站点域名（帮助文案："Affects sitemap and SEO links only. Reverse proxy binding is configured in your BT panel."）、时区 Select
- SEO：全局 title 模板、default description、robots 开关
- Crawling：全局默认频率、夜间降频开关
- Language：启用语种多选（英文必选）
- SMTP（预留，折叠 "Coming in P2"）

字段失焦校验 + 底部 Save；未保存离开 = 确认 Dialog。

### 5.8 在线更新 `/update`

状态机（长任务规范）：

```
IDLE ──[Check for updates]──▶ UP_TO_DATE ("v1.2.0 is current")
                    │
                    ▶ AVAILABLE: 版本号 + changelog 列表 + [Update now]
                                    │ 确认 Dialog: 备份提示 + 预计重启窗口
                                    ▼
                    RUNNING: 分步进度（非百分比，步序灯）
                      1 Pull image ──── ○ ● ○ ○ ○
                      2 Backup database
                      3 Run migrations
                      4 Restart services
                      (当前步 spinner，完成步 emerald 勾)
                                    │
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
                SUCCESS                        FAILED
        "Updated to v1.3.0"          "Rolled back to v1.2.0"
        [View release notes]         失败原因 mono 日志
                                     [Download log] [Retry]
```

- RUNNING 期间：全后台顶部琥珀横幅；导航禁用敏感项；**断线/刷新后轮询状态接口恢复进度显示**
- Tab2 更新历史：表（版本/时间/结果/耗时），失败行可展开日志
- 检测源：GitHub Releases API；比对当前版本（镜像内置 VERSION 文件）

## 6. 全局状态规范（复用组件）

| 状态 | 统一模式 |
|---|---|
| loading | Skeleton（卡片同比例/表格同结构），禁止转圈遮挡 |
| empty | 图标(Lucide 40px zinc-400) + 一句具体说明 + 一个动作按钮；禁止裸 "No data" |
| partial/stale | 琥珀细条 + "Data as of HH:mm" + tooltip 原因；数据照常展示 |
| error | 区域级：内联说明 + Retry；表单级：字段下方红字；网络级：toast |
| permission | 前台：Dialog 登录引导；后台：403 整页 |
| success | toast（右下，黑底白字，图标 Check，3s 自动消失） |
| long-running | 步序灯进度 + 全局横幅 + 断线恢复（仅更新流程） |

## 7. 动效预算（operational 克制）

允许：150-200ms CSS 过渡（hover/焦点/Switch/抽屉）、榜单新行淡入、数字更新单次亮度脉冲。
禁止：Lenis 平滑滚动、GSAP、自定义光标、视差、页面转场动画、hero 动画。
`prefers-reduced-motion: reduce`：全部过渡降级为瞬时（0ms），淡入改为直接显示。

## 8. 无障碍基线

- 语义 HTML：榜单卡为 `<a>` 包裹、后台表格 `<table>` 完整语义、Dialog `role="dialog"`
- focus-visible：2px emerald 外环，不被裁切
- 对比：正文 AA；emerald 文字用 700 级保 AA
- 键盘：筛选器/卡片/表格行/操作菜单全键盘可达，Tab 顺序 = 视觉顺序
- 图 alt = 商品标题；装饰图标 `aria-hidden`

## 9. 页面级 SEO 落地检查表

- [ ] 游客可见全部榜单与详情（无登录墙）
- [ ] 每商品唯一语义 URL `/product/{slug}`，canonical 自指
- [ ] H1 唯一；筛选组合 URL 可索引（query 规范化）
- [ ] JSON-LD Product（name/image/offers）
- [ ] sitemap.xml 自动含商品页 + 分页；robots.txt 允许 + 屏蔽 /login /register /favorites /account
- [ ] OG/Twitter 卡：商品主图 + 标题
- [ ] 404/410 均带推荐出口，不留死胡同

## 10. 设计自审（交付前）

1. 主任务首屏可见：首页首屏即榜单+筛选（无 hero 阻挡）— 通过
2. 新用户无文档可用：筛选即所见即所得，游客全量可看 — 通过
3. 回访者更快：筛选 query 可存、收藏可存（P1 saved filter）— 通过
4. 七类状态覆盖：见第 6 节 — 通过
5. 每屏一个主动作：详情页主按钮唯一；更新页唯一入口 — 通过
6. 危险操作：更新/禁用均确认+分离，隐藏可撤销 — 通过
7. 表单错误字段就近 inline — 通过
8. 扫视优先：mono 数字列 + 表格行高 44 + 告警置顶 — 通过
9. 导航匹配心智：前台单层浏览、后台两组侧栏 — 通过
10. 动作后下一步明确：收藏 toast、更新成功引导日志 — 通过
11. 硬约束复查：无 emoji / 无左蓝边 / 6px 圆角 / 无深紫 / 仅浅色 — 通过
12. 反 AI 味检查：暖白底非纯白、非默认 shadcn 主题、无三卡营销骨架、真实文案 — 通过
