import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { SourcesService } from './sources.service'

@UseGuards(AdminGuard)
@Controller('admin/sources')
export class SourcesController {
  constructor(private svc: SourcesService) {}

  @Get()
  list() {
    return this.svc.list()
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: { enabled?: boolean; intervalMin?: number; countries?: string[]; categories?: string[] },
  ) {
    return this.svc.update(id, dto)
  }

  @Post(':id/reset')
  reset(@Param('id') id: string) {
    return this.svc.resetCircuit(id)
  }
}
