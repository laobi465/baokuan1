#!/bin/sh
# TrendPick one-click installer
# Usage: curl -fsSL https://raw.githubusercontent.com/OWNER/trendpick/main/install.sh | bash -s -- --domain example.com [--dir /opt/trendpick] [--prefix ghcr.io/owner/trendpick] [--cn]
set -eu

DOMAIN=""
DIR="/opt/trendpick"
PREFIX=""
CN=""

while [ $# -gt 0 ]; do
  case "$1" in
    --domain) DOMAIN="$2"; shift 2 ;;
    --dir) DIR="$2"; shift 2 ;;
    --prefix) PREFIX="$2"; shift 2 ;;
    --cn) CN="1"; shift ;;
    *) echo "unknown option: $1"; exit 1 ;;
  esac
done

if [ -z "$DOMAIN" ]; then
  echo "ERROR: --domain is required (e.g. --domain trend.example.com)"
  exit 1
fi

GH_RAW="https://raw.githubusercontent.com"
COMPOSE_URL="${GH_RAW}/yourname/trendpick/main/docker-compose.yml"

echo "==> TrendPick installer"
echo "    domain : $DOMAIN"
echo "    dir    : $DIR"

# 1. detect / install docker
if ! command -v docker >/dev/null 2>&1; then
  echo "==> Docker not found, installing"
  if [ "$CN" = "1" ]; then
    curl -fsSL https://get.docker.com | sh -s -- --mirror Aliyun
  else
    curl -fsSL https://get.docker.com | sh
  fi
fi
command -v docker >/dev/null 2>&1 || { echo "ERROR: docker install failed"; exit 1; }

# 2. detect compose
COMPOSE=""
if docker compose version >/dev/null 2>&1; then
  COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE="docker-compose"
else
  echo "==> Installing docker compose plugin"
  mkdir -p /usr/local/lib/docker/cli-plugins
  curl -fsSL "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/lib/docker/cli-plugins/docker-compose
  chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
  docker compose version >/dev/null 2>&1 || { echo "ERROR: compose install failed"; exit 1; }
  COMPOSE="docker compose"
fi
echo "==> compose: $COMPOSE"

# 3. prepare app dir + .env
mkdir -p "$DIR"
ENV_FILE="$DIR/.env"
if [ -f "$ENV_FILE" ]; then
  echo "==> existing .env found, preserving (upgrade scenario)"
else
  echo "==> generating .env"
  gen() {
    if command -v openssl >/dev/null 2>&1; then
      openssl rand -hex 24 2>/dev/null || head -c 48 /dev/urandom | od -An -tx1 | tr -d ' \n'
    else
      head -c 48 /dev/urandom | od -An -tx1 | tr -d ' \n'
    fi
  }
  POSTGRES_PASSWORD="$(gen)"
  JWT_SECRET="$(gen)"
  [ -n "$PREFIX" ] || PREFIX="ghcr.io/yourname/trendpick"
  cat > "$ENV_FILE" <<EOF
TAG=latest
IMAGE_PREFIX=$PREFIX
SITE_URL=https://$DOMAIN
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=trendpick
POSTGRES_USER=trendpick
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
REDIS_HOST=redis
REDIS_PORT=6379
JWT_SECRET=$JWT_SECRET
ADMIN_INITIAL_PASSWORD=admin123
GITHUB_REPO=yourname/trendpick
GITHUB_TOKEN=
APP_DIR=$DIR
UPDATE_STATUS_FILE=/data/update-status.json
API_INTERNAL_URL=http://server:4000
API_PROXY_URL=http://server:4000
EOF
  chmod 600 "$ENV_FILE"
fi

# 4. download compose
echo "==> downloading docker-compose.yml"
if [ "$CN" = "1" ]; then
  curl -fsSL "${GH_RAW}/yourname/trendpick/main/docker-compose.yml" -o "$DIR/docker-compose.yml" \
    || curl -fsSL "https://ghproxy.com/${COMPOSE_URL}" -o "$DIR/docker-compose.yml"
else
  curl -fsSL "$COMPOSE_URL" -o "$DIR/docker-compose.yml"
fi

# 5. run installer (create tables + seed admin)
echo "==> initializing database (prisma migrate + seed)"
(cd "$DIR" && $COMPOSE --profile install run --rm installer)

# 6. start stack
echo "==> starting services"
(cd "$DIR" && $COMPOSE up -d postgres redis server worker web admin)

# 7. wait for health
echo "==> waiting for API health"
i=0
while [ $i -lt 120 ]; do
  if curl -sf http://127.0.0.1:4000/api/health >/dev/null 2>&1; then
    echo "==> API is healthy"
    break
  fi
  i=$((i + 1))
  sleep 1
done
if [ $i -ge 120 ]; then
  echo "WARNING: API health check timed out - check logs with: cd $DIR && $COMPOSE logs -f server"
fi

echo ""
echo "======================================================"
echo " TrendPick installed"
echo "   Frontend : https://$DOMAIN"
echo "   Admin    : https://$DOMAIN/admin   (port 3001, bound to 127.0.0.1; reverse proxy via BT panel)"
echo "   Admin user : admin   initial password: admin123"
echo "   .env       : $ENV_FILE"
echo ""
echo " Common commands (cd $DIR):"
echo "   logs        : $COMPOSE logs -f server worker"
echo "   upgrade     : rerun this installer (keeps .env and data)"
echo "   stop        : $COMPOSE stop"
echo "   uninstall   : $COMPOSE down -v  (removes data volumes!)"
echo "======================================================"
echo "IMPORTANT: change the admin password on first login,"
echo "and set your domain under Admin > Settings > General."
