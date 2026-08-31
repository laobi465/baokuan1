import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common'
import { Request } from 'express'
import { UserGuard } from '../user-auth/user.guard'
import { FavoritesService } from './favorites.service'

@UseGuards(UserGuard)
@Controller('favorites')
export class FavoritesController {
  constructor(private svc: FavoritesService) {}

  @Get()
  list(@Req() req: Request) {
    return this.svc.list((req.user as { userId: number }).userId)
  }

  @Post()
  add(@Req() req: Request, @Body() b: { productId: number }) {
    return this.svc.add((req.user as { userId: number }).userId, b.productId)
  }

  @Delete(':productId')
  remove(@Req() req: Request, @Param('productId') productId: number) {
    return this.svc.remove((req.user as { userId: number }).userId, productId)
  }
}

@UseGuards(UserGuard)
@Controller('filters')
export class SavedFilterController {
  constructor(private svc: FavoritesService) {}

  @Get()
  list(@Req() req: Request) {
    return this.svc.listFilters((req.user as { userId: number }).userId)
  }

  @Post()
  create(@Req() req: Request, @Body() b: { name: string; query: Record<string, unknown> }) {
    return this.svc.saveFilter((req.user as { userId: number }).userId, b.name, b.query)
  }

  @Delete(':id')
  remove(@Req() req: Request, @Param('id') id: number) {
    return this.svc.removeFilter((req.user as { userId: number }).userId, id)
  }
}
