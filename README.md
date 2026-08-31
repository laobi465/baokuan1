# TrendPick

海外爆款商品实时选品平台：聚合 TikTok Shop 与 Amazon 的公开榜单，分钟级自动替换，驱动电商选品决策。

- 面向海外运营者，前端全量 SEO（SSR/ISR + sitemap + JSON-LD）
- 支持自运营与开源自部署（数据全部保存在部署者自己的数据库）
- 超管后台可视化配置：域名、SEO、抓取源、在线更新（GitHub Releases 自动拉取，失败自动回滚）

## 功能

- TikTok Creative Center Top Products / Amazon Movers & Shakers / Amazon Best Sellers 实时榜单聚合
- 统一热度评分（排名 + 增长率 + 出现频次加权），跨平台可比
- 商品详情页：价格、增长率、排名与热度历史曲线、原平台跳转
- 筛选：平台 / 国家 / 类目 / 时间窗；注册用户可收藏商品
- 超管后台：仪表盘、商品管理（置顶/隐藏）、数据源配置（频率/国家/类目/熔断重置）、用户管理、站点设置、在线更新
- 抓取容错：限速 + 指数退避 + 熔断器，单源失效不影响全站；90 天快照滚动清理

## 技术栈

| 层 | 技术 |
|---|---|
| 前台 | Next.js 14 (App Router / SSR / ISR / next-intl) |
| 超管后台 | Vite + React 18 + React Router |
| 后端 | NestJS 10（api / worker / updater 多角色） |
| 数据库 | PostgreSQL 16（Prisma 5） |
| 队列 | BullMQ + Redis 7 |
| 部署 | Docker Compose + GHCR + GitHub Actions |

## 快速开始

### 方式一：一键安装（推荐）

```bash
curl -fsSL https://raw.githubusercontent.com/laobi465/baokuan1/main/install.sh | bash -s -- --domain your-domain.com
```

脚本自动安装 Docker / Compose、生成随机密钥、建库建表、启动全家桶。首次数据约 15 分钟内出现。

国内服务器加 `--cn`（走阿里云镜像源 + 代理下载）。

### 方式二：手动 Docker Compose

```bash
git clone https://github.com/laobi465/baokuan1.git
cd trendpick
cp .env.example .env      # 修改 POSTGRES_PASSWORD / JWT_SECRET / IMAGE_PREFIX
docker compose --profile install run --rm installer
docker compose up -d postgres redis server worker web admin
```

### 环境变量

| 变量 | 说明 |
|---|---|
| `TAG` | 镜像版本（在线更新系统自动改写） |
| `IMAGE_PREFIX` | 镜像仓库前缀，如 `ghcr.io/<owner>/trendpick` |
| `SITE_URL` | 站点 URL，驱动 sitemap / canonical / JSON-LD |
| `POSTGRES_*` | PostgreSQL 连接信息 |
| `REDIS_HOST` / `REDIS_PORT` | Redis 连接 |
| `JWT_SECRET` | 至少 16 位随机串 |
| `ADMIN_INITIAL_PASSWORD` | 初始超管密码（默认 admin123） |
| `GITHUB_REPO` / `GITHUB_TOKEN` | 在线更新检测源（可选） |

## 在线更新

超管后台 → Online Update：检测 GitHub Releases 新版本 → 自动 `pg_dump` 备份 → 拉取新镜像 → 重启服务 → 校验健康；失败自动回滚旧镜像并恢复环境变量。更新历史与回滚记录可在后台查看。

## 常见问题

- **首次安装多久出数据？** 默认每 15 分钟轮询一次数据源，首个抓取周期后即有数据。
- **端口与安全组**：前台 3000、后台 3001 默认仅绑定本机 `127.0.0.1`，由宝塔 Nginx 反代对外（只需放行 80/443）。若不走反代直接访问，需改 compose 端口绑定并放行对应端口。
- **如何绑定域名？** 在宝塔面板添加站点并反向代理到 `127.0.0.1:3000`（后台 `127.0.0.1:3001`）。应用内"站点域名"配置仅影响自身产出的 SEO 链接。
- **数据库要求**：PostgreSQL 16（Docker 镜像内置，无需单独安装）。
- **如何升级？** 重跑 install.sh（保留 .env 与数据卷），或使用后台在线更新。

## 宝塔面板部署教程

见 [docs/deploy-baota.md](./docs/deploy-baota.md)。

## License

MIT
