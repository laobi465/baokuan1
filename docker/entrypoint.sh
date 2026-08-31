#!/bin/sh
set -e
cd /app/apps/server

run_migrations() {
  if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
    echo "[entrypoint] applying prisma migrations"
    npx prisma migrate deploy || echo "[entrypoint] migration skipped/failed - continuing"
  fi
}

case "${ROLE:-api}" in
  api)
    run_migrations
    exec node dist/main.js
    ;;
  worker)
    run_migrations
    exec node dist/worker.js
    ;;
  all)
    # ScraperRuntime 在 ROLE!=api 时于 api 进程内内嵌 worker，避免双队列
    run_migrations
    exec node dist/main.js
    ;;
  updater)
    exec node dist/update-runner.js
    ;;
  *)
    echo "unknown ROLE=${ROLE}"; exit 1
    ;;
esac
