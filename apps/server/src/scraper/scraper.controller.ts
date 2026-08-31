import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../admin-auth/admin.guard'
import { IngestService } from './ingest.service'
import { ScraperRuntime } from './scraper.runtime'

@UseGuards(AdminGuard)
@Controller('admin/scrape')
export class ScraperController {
  constructor(
    private runtime: ScraperRuntime,
    private ingest: IngestService,
  ) {}

  @Post('sources')
  run(@Body() b: { sourceId: string }) {
    return this.runtime.scrape(b.sourceId)
  }

  @Post('cleanup')
  cleanup() {
    return this.ingest.cleanup()
  }
}
