import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { compare, hash } from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service'
import { AdminLoginDto, ChangePasswordDto } from './dto'

@Injectable()
export class AdminAuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async login(dto: AdminLoginDto) {
    const admin = await this.prisma.admin.findUnique({ where: { email: dto.account.toLowerCase() } })
    if (!admin || !(await compare(dto.password, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials')
    }
    const token = await this.jwt.signAsync({ sub: admin.id, typ: 'admin' })
    return { token, mustChangePassword: admin.mustChangePassword }
  }

  async changePassword(adminId: number, dto: ChangePasswordDto) {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } })
    if (!admin || !(await compare(dto.currentPassword, admin.passwordHash))) {
      throw new ForbiddenException('Current password is incorrect')
    }
    await this.prisma.admin.update({
      where: { id: adminId },
      data: { passwordHash: await hash(dto.newPassword, 10), mustChangePassword: false },
    })
    return { ok: true }
  }

  async getProfile(adminId: number) {
    const a = await this.prisma.admin.findUniqueOrThrow({ where: { id: adminId } })
    return { id: a.id, email: a.email, mustChangePassword: a.mustChangePassword }
  }
}
