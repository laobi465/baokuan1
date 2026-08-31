# 宝塔面板 Docker 部署教程（TrendPick）

本教程面向小白，在宝塔面板上完成 TrendPick 的安装、反代、SSL 与日常运维。

## 前提

- 宝塔面板 ≥ 7.x，已安装 **Docker 管理器**（软件商店 → Docker 管理器，一键安装）
- 一台有公网 IP 的云服务器（Ubuntu / Debian / CentOS 均可）

## 步骤 1：SSH 执行一键安装

通过宝塔"终端"（或任意 SSH 工具）执行：

```bash
curl -fsSL https://raw.githubusercontent.com/laobi465/baokuan1/main/install.sh | bash -s -- --domain 你的域名.com
```

- 国内服务器追加 `--cn`
- 脚本自动安装 Docker/Compose、生成随机密钥、建库建表并启动全部服务
- 安装完成输出：前台/后台地址、初始账号（admin/admin123）、.env 位置

验证服务：

```bash
docker ps
# 应看到 postgres / redis / server / worker / web / admin 六个容器
curl -sf http://127.0.0.1:4000/api/health
```

## 步骤 2：宝塔添加站点（反代）

1. 宝塔 → 网站 → 添加站点，域名填你的域名，PHP 版本选"纯静态"
2. 站点设置 → 反向代理 → 添加反向代理：
   - 前台：代理名称 `trendpick-web`，目标 URL `http://127.0.0.1:3000`
   - 后台（建议单独子域名或路径）：目标 URL `http://127.0.0.1:3001`，并开启"仅本机"或加访问密码保护

> 说明：宝塔反代层绑定的域名决定用户访问的地址；应用后台"设置 → General → Domain"只影响应用自己生成的 sitemap/canonical 链接，建议两边保持一致。

## 步骤 3：SSL 证书

宝塔 → 站点设置 → SSL → Let's Encrypt 一键申请并开启"强制 HTTPS"。

## 步骤 4：首登与配置

1. 浏览器打开前台域名，确认榜单正常（首次数据约 15 分钟出现）
2. 打开后台（`https://域名:3001` 或你配置的后台反代地址），用 `admin / admin123` 登录
3. 系统强制要求修改密码（新密码至少 8 位）
4. 后台 → Settings → General：填写站点名称与域名；SEO 分组配置 title 模板与描述
5. 后台 → Sources：确认三个数据源已启用，可点击 "Run now" 立即触发抓取

## 升级

两种方式任选：

1. **后台在线更新**（推荐）：Online Update → 检测到新版本 → 确认更新。系统会自动 `pg_dump` 备份、拉新镜像、重启、校验健康，失败自动回滚。
2. **重跑安装脚本**：再次执行步骤 1 的命令（保留 .env 与数据卷，视为升级）。

## 备份与恢复

数据库备份（cron 可定时）：

```bash
cd /opt/trendpick
docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > backup-$(date +%F).sql
```

恢复：

```bash
cat backup.sql | docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

## 常见问题

- **镜像拉取慢**：在 Docker 配置中设置国内镜像加速（如 `https://docker.m.daocloud.io`），或 install.sh 加 `--cn`
- **compose 权限报错**：确认当前用户属于 `docker` 组，或使用 `sudo`
- **前台空白/502**：`docker compose -f /opt/trendpick/docker-compose.yml logs -f web server` 查看日志
- **修改初始密码后忘记**：进入 server 容器执行 `node dist/bootstrap.js`（幂等，仅当 admin 表为空时重建 admin 账号，不影响数据）
