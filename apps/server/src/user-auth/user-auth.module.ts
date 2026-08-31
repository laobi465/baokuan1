import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { SettingsModule } from '../settings/settings.module'
import { AdminUsersController } from './admin-users.controller'
import { UserAuthController } from './user-auth.controller'
import { UserAuthService } from './user-auth.service'
import { UserJwtStrategy } from './user-jwt.strategy'
import { UserGuard } from './user.guard'
import { env } from '../env'

@Module({
  imports: [JwtModule.register({ secret: env.JWT_SECRET, signOptions: { expiresIn: '7d' } }), SettingsModule],
  controllers: [UserAuthController, AdminUsersController],
  providers: [UserAuthService, UserJwtStrategy, UserGuard],
  exports: [UserGuard, JwtModule],
})
export class UserAuthModule {}
