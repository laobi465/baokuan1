import { SourceAdapter } from '../source-adapter'
import { TikTokTopAdapter } from './tiktok-top.adapter'
import { AmazonBestAdapter, AmazonMoversAdapter } from './amazon.adapter'

export const ADAPTERS: Record<string, SourceAdapter> = {
  'tiktok-top': new TikTokTopAdapter(),
  'amazon-movers': new AmazonMoversAdapter(),
  'amazon-best': new AmazonBestAdapter(),
}
