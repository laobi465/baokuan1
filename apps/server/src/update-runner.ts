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
