import { describe, expect, it, vi } from 'vitest'
import { hash } from 'bcryptjs'
import { AdminAuthService } from './admin-auth.service'

function makeService(admin: unknown) {
  const prisma: { admin: Record<string, ReturnType<typeof vi.fn>> } = {
    admin: {
      findUnique: vi.fn().mockResolvedValue(admin),
      update: vi.fn().mockResolvedValue({}),
    },
  }
  const jwt = { signAsync: vi.fn().mockResolvedValue('tok') }
  return new AdminAuthService(prisma as never, jwt as never)
}

describe('AdminAuthService', () => {
  it('login rejects wrong password', async () => {
    const realHash = await hash('admin123', 4)
    const svc = makeService({ id: 1, email: 'admin', passwordHash: realHash, mustChangePassword: true })
    await expect(svc.login({ account: 'admin', password: 'wrong' })).rejects.toThrow()
  })

  it('login returns token and flag', async () => {
    const realHash = await hash('admin123', 4)
    const svc = makeService({ id: 1, email: 'admin', passwordHash: realHash, mustChangePassword: true })
    expect(await svc.login({ account: 'admin', password: 'admin123' })).toEqual({ token: 'tok', mustChangePassword: true })
  })

  it('change password verifies current', async () => {
    const realHash = await hash('old12345', 4)
    const prisma: { admin: Record<string, ReturnType<typeof vi.fn>> } = {
      admin: { findUnique: vi.fn().mockResolvedValue({ id: 1, passwordHash: realHash }), update: vi.fn() },
    }
    const svc = new AdminAuthService(prisma as never, {} as never)
    await expect(svc.changePassword(1, { currentPassword: 'wrong', newPassword: 'newpass12' })).rejects.toThrow()
  })
})
