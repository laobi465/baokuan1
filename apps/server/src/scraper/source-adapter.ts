import { RawProduct } from '@trendpick/shared'

export interface SourceFetchConfig {
  countries: string[]
  categories: string[]
}

export interface SourceAdapter {
  readonly id: string
  readonly name: string
  fetch(config: SourceFetchConfig): Promise<RawProduct[]>
}
