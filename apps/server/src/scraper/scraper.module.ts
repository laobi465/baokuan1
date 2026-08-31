import { Module } from '@nestjs/common'
import { ScraperController } from './scraper.controller'
import { IngestService } from './ingest.service'
import { ScraperRuntime } from './scraper.runtime'

@Module({
  controllers: [ScraperController],
  providers: [IngestService, ScraperRuntime],
  exports: [IngestService, ScraperRuntime],
})
export class ScraperModule {}
