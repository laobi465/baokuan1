import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class AdminGuard extends AuthGuard('admin-jwt') implements CanActivate {
  constructor(private prisma: PrismaService) {
    super()
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const ok = (await super.canActivate(context)) as boolean
    if (!ok) return false
    const req = context.switchToHttp().getRequest()
    const path: string = req.path ?? ''
    if (path.endsWith('/auth/change-password') || path.endsWith('/auth/profile')) return true
    const admin = await this.prisma.admin.findUnique({ where: { id: req.user.adminId } })
    if (admin?.mustChangePassword) {
      throw new ForbiddenException({
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'Password change required before using the admin API',
      })
    }
    return true
  }
}
