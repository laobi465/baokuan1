import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { PrismaService } from './prisma/prisma.service'
import { seed } from './seed'
import { env } from './env'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api')
  app.enableCors()
  await seed(app.get(PrismaService))
  await app.listen(env.PORT)
  console.log(`[api] listening on :${env.PORT} v${env.APP_VERSION}`)
}

if (env.ROLE !== 'worker' && env.ROLE !== 'updater') {
  bootstrap()
}
