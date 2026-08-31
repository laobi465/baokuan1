import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { compare, hash } from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service'
import { LoginDto, RegisterDto } from './dto'

@Injectable()
export class UserAuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto, registrationEnabled = true) {
    if (!registrationEnabled) throw new ForbiddenException('Registration is disabled')
    const email = dto.email.toLowerCase()
    const exists = await this.prisma.user.findUnique({ where: { email } })
    if (exists) throw new ConflictException('Email already registered')
    const user = await this.prisma.user.create({ data: { email, passwordHash: await hash(dto.password, 10) } })
    return this.issue(user.id)
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } })
    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials')
    }
    if (user.status !== 'active') throw new ForbiddenException('Account disabled')
    return this.issue(user.id)
  }

  async me(userId: number) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, status: true, plan: true, createdAt: true },
    })
    return u
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } })
    if (!(await compare(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException('Current password is incorrect')
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hash(newPassword, 10) },
    })
    return { ok: true }
  }

  private async issue(userId: number) {
    const token = await this.jwt.signAsync({ sub: userId, typ: 'user' })
    return { token }
  }
}
