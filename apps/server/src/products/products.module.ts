import { Module } from '@nestjs/common'
import { MetaController } from './meta.controller'
import { ProductsController } from './products.controller'
import { ProductsService } from './products.service'

@Module({
  controllers: [ProductsController, MetaController],
  providers: [ProductsService],
})
export class ProductsModule {}
