import { Controller, Get } from '@nestjs/common'
import { env } from './env'

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { ok: true, version: env.APP_VERSION, role: env.ROLE }
  }
}
