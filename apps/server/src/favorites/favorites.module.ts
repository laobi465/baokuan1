import { Module } from '@nestjs/common'
import { FavoritesController, SavedFilterController } from './favorites.controller'
import { FavoritesService } from './favorites.service'

@Module({
  controllers: [FavoritesController, SavedFilterController],
  providers: [FavoritesService],
})
export class FavoritesModule {}
