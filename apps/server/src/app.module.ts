import { Module } from '@nestjs/common'
import { AdminAuthModule } from './admin-auth/admin-auth.module'
import { FavoritesModule } from './favorites/favorites.module'
import { HealthController } from './health.controller'
import { PrismaModule } from './prisma/prisma.module'
import { ProductsModule } from './products/products.module'
import { ScraperModule } from './scraper/scraper.module'
import { SettingsModule } from './settings/settings.module'
import { SourcesModule } from './sources/sources.module'
import { UpdateModule } from './update/update.module'
import { UserAuthModule } from './user-auth/user-auth.module'

@Module({
  imports: [
    PrismaModule,
    AdminAuthModule,
    ProductsModule,
    SourcesModule,
    SettingsModule,
    UserAuthModule,
    FavoritesModule,
    UpdateModule,
    ScraperModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
