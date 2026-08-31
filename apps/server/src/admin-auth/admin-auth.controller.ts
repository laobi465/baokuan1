import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common'
import { Request } from 'express'
import { AdminAuthService } from './admin-auth.service'
import { AdminLoginDto, ChangePasswordDto } from './dto'
import { AdminGuard } from './admin.guard'

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private svc: AdminAuthService) {}

  @Post('login')
  login(@Body() dto: AdminLoginDto) {
    return this.svc.login(dto)
  }

  @UseGuards(AdminGuard)
  @Post('change-password')
  change(@Req() req: Request, @Body() dto: ChangePasswordDto) {
    return this.svc.changePassword((req.user as { adminId: number }).adminId, dto)
  }

  @UseGuards(AdminGuard)
  @Get('profile')
  profile(@Req() req: Request) {
    return this.svc.getProfile((req.user as { adminId: number }).adminId)
  }
}
