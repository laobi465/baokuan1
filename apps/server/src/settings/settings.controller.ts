import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { SettingsService, SiteSettings } from './settings.service'

@Controller('settings')
export class SettingsController {
  constructor(private svc: SettingsService) {}

  @Get()
  get() {
    return this.svc.get() // 公开：前台 SSR 读取
  }

  @UseGuards(AdminGuard)
  @Put('admin')
  update(@Body() patch: Partial<SiteSettings>) {
    return this.svc.update(patch)
  }
}
