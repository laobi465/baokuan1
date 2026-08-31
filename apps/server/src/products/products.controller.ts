import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common'
import { ProductQuery, ProductsService } from './products.service'

@Controller('products')
export class ProductsController {
  constructor(private svc: ProductsService) {}

  @Get()
  list(@Query() q: ProductQuery) {
    return this.svc.list(q)
  }

  @Get(':slug')
  async detail(@Param('slug') slug: string) {
    const d = await this.svc.detail(slug)
    if (!d) throw new NotFoundException('Product not found')
    return d
  }
}
