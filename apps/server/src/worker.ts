import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { env } from './env'

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule)
  console.log(`[worker] scraper runtime active v${env.APP_VERSION}`)
  process.on('SIGTERM', async () => {
    await app.close()
    process.exit(0)
  })
}

bootstrap()
