import { Module } from '@nestjs/common'
import { DashboardController } from './dashboard.controller'
import { SourcesController } from './sources.controller'
import { SourcesService } from './sources.service'

@Module({
  controllers: [SourcesController, DashboardController],
  providers: [SourcesService],
})
export class SourcesModule {}
