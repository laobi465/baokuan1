import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { AdminAuthController } from './admin-auth.controller'
import { AdminAuthService } from './admin-auth.service'
import { AdminGuard } from './admin.guard'
import { AdminJwtStrategy } from './jwt.strategy'
import { env } from '../env'

@Module({
  imports: [JwtModule.register({ secret: env.JWT_SECRET, signOptions: { expiresIn: '12h' } })],
  controllers: [AdminAuthController],
  providers: [AdminAuthService, AdminJwtStrategy, AdminGuard],
  exports: [AdminGuard, JwtModule],
})
export class AdminAuthModule {}
