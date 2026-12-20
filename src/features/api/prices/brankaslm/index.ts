import { brankaslmConfig as config } from './config'
import route from './route'

export function register() {
  return {
    name: config.name,
    displayName: config.displayName,
    logo: config.logo,
    favicon: config.favicon ?? null,
    cover: config.cover ?? null,
    urlHomepage: config.urlHomepage,
    route,
    cached: config.cached ?? true,
  }
}
export { config as brankaslmConfig }
export { scrapeBrankaslmForFetchOrCache, scrapeBrankaslmPrices } from './scrape'
export type {
  BrankaslmFetchOrCacheScrapeResult,
  BrankaslmScrapeBody,
  BrankaslmScrapeResult,
} from './scrape'
export default route
