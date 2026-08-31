import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common'
import { Request } from 'express'
import { SettingsService } from '../settings/settings.service'
import { UserAuthService } from './user-auth.service'
import { LoginDto, RegisterDto } from './dto'
import { UserGuard } from './user.guard'

@Controller('auth')
export class UserAuthController {
  constructor(
    private svc: UserAuthService,
    private settings: SettingsService,
  ) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    const s = await this.settings.get()
    return this.svc.register(dto, s.registrationEnabled)
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.svc.login(dto)
  }

  @UseGuards(UserGuard)
  @Get('me')
  me(@Req() req: Request) {
    return this.svc.me((req.user as { userId: number }).userId)
  }

  @UseGuards(UserGuard)
  @Post('change-password')
  change(@Req() req: Request, @Body() b: { currentPassword: string; newPassword: string }) {
    return this.svc.changePassword(
      (req.user as { userId: number }).userId,
      b.currentPassword,
      b.newPassword,
    )
  }
}
