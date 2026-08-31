import { Body, Controller, Get, HttpException, HttpStatus, Post, UseGuards } from '@nestjs/common'
import { execSync } from 'node:child_process'
import { AdminGuard } from '../admin-auth/admin.guard'
import { env } from '../env'
import { PrismaService } from '../prisma/prisma.service'
import { readStatus } from './update.status'
import { UpdateService } from './update.service'

@UseGuards(AdminGuard)
@Controller('admin/update')
export class UpdateController {
  constructor(
    private svc: UpdateService,
    private prisma: PrismaService,
  ) {}

  @Get('check')
  check() {
    return this.svc.check()
  }

  @Get('status')
  status() {
    return this.svc.status()
  }

  @Get('history')
  history() {
    return this.svc.history()
  }

  @Post('execute')
  async execute(@Body() b: { version?: string }) {
    if (readStatus()?.status === 'running') {
      throw new HttpException('Update already in progress', HttpStatus.FORBIDDEN)
    }
    const check = await this.svc.check()
    const to = b.version || check.latest || ''
    if (!to || to === check.current) throw new HttpException('No target version', HttpStatus.BAD_REQUEST)
    await this.prisma.updateLog.create({ data: { fromVersion: check.current, toVersion: to, status: 'running' } })
    const appDir = env.APP_DIR
    execSync(`docker compose --profile update run -d --name trendpick-updater -e TARGET_VERSION=${to} updater`, {
      cwd: appDir,
      stdio: 'ignore',
    })
    return { ok: true, toVersion: to }
  }
}
