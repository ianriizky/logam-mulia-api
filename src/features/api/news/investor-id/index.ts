import { investorIdConfig as config } from './config'
import route from './route'

export function register() {
  return {
    name: config.name,
    displayName: config.displayName,
    logo: config.logo,
    favicon: config.favicon ?? null,
    cover: config.cover ?? null,
    urlHomepage: config.urlHomepage,
    url: config.url,
    route,
    cached: false,
  }
}
export { config as investorIdConfig }
export default route
