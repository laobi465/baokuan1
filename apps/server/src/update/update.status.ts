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
