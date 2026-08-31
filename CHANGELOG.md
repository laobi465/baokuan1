# Changelog

## v1.0.0

- 首发版本：海外爆款选品平台完整实现
  - 前台（Next.js）：首页榜单 + 筛选、商品详情（SEO/JSON-LD/历史曲线）、登录注册收藏、i18n 中英、sitemap/robots
  - 超管后台（Vite SPA）：仪表盘、商品管理、数据源配置与熔断重置、用户管理、站点设置、在线更新
  - 后端（NestJS）：多角色（api/worker/updater）、Prisma + PostgreSQL 16、BullMQ 调度、抓取熔断与 90 天清理、JWT 认证（首登强制改密）
  - 数据源：TikTok Creative Center、Amazon Movers & Shakers、Amazon Best Sellers
  - 部署：多角色 Dockerfile、docker-compose（含 installer/updater profile）、SSH 一键安装、GitHub Actions（CI + Release/GHCR）、宝塔面板教程
