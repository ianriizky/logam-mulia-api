import type { Bindings } from '@/types'

import * as cheerio from 'cheerio'
import { Hono } from 'hono'

import { HtmlScraper, createErrorResponse, defaultScrapingOptions, parseCurrency } from '@/lib'
import { fetchOrCache } from '@/lib/services/price-service'

const config = {
  name: 'antaremas',
  displayName: 'Antaremas',
  logo: '',
  urlHomepage: 'https://antaremas.com',
  url: 'https://antaremas.com/harga-emas',
  engine: 'cheerio' as const,
  currency: 'IDR',
  active: true,
  selector: { html: 'html:body' },
}

const scraper = new HtmlScraper(config.name, config)
const route = new Hono<{ Bindings: Bindings }>()
const headers = { ...defaultScrapingOptions.headers }
delete headers['Accept-Encoding']

route.get('/', async (c) => {
  const result = await fetchOrCache(
    c.env,
    config.name,
    { refresh: c.req.query('refresh') === 'true' },
    async () => {
      const result = await scraper.scrape(undefined, { ...defaultScrapingOptions, headers })
      if (!result.success) return result

      const $ = cheerio.load((result.data as { html: string }).html)
      const tables = $('table').toArray()

      const header = (table: (typeof tables)[number]) =>
        $(table)
          .find('tr')
          .first()
          .find('th, td')
          .map((_, cell) => $(cell).text().trim())
          .get()
          .join(' ')

      const priceTable = tables.find((table) => /^ukuran\s+harga beli$/i.test(header(table)))
      const buybackTable = tables.find((table) => /^harga buyback\s+harga$/i.test(header(table)))
      let buyback: number | null = null

      if (buybackTable)
        $(buybackTable)
          .find('tr')
          .each((_, row) => {
            const cells = $(row).find('td')

            if (/^buyback\s+per\s+1\s*gr$/i.test(cells.eq(0).text().trim()))
              buyback = parseCurrency(cells.eq(1).text()) || null
          })

      const rows: {
        material: string
        materialType: string
        weight: number
        weightUnit: string
        sellPrice: number
        buybackPrice: number | null
      }[] = []

      if (priceTable)
        $(priceTable)
          .find('tr')
          .each((_, row) => {
            const cells = $(row).find('td')

            const weight = cells
              .eq(0)
              .text()
              .trim()
              .match(/^(\d+(?:[.,]\d+)?)\s*gram$/i)

            const price = cells.eq(1).text().trim()
            if (!weight || !/^Rp\.?\s*[\d.,]+$/i.test(price)) return
            const grams = Number(weight[1].replace(',', '.'))
            const sellPrice = parseCurrency(price)

            if (grams > 0 && sellPrice > 0)
              rows.push({
                material: 'gold',
                materialType: 'Antam Certicard',
                weight: grams,
                weightUnit: 'gr',
                sellPrice,
                buybackPrice: grams === 1 ? buyback : null,
              })
          })

      return rows.length
        ? { ...result, data: rows }
        : { ...result, success: false, error: 'No prices found in page content' }
    },
  )

  return result.success
    ? c.json(result)
    : c.json(createErrorResponse(result.error ?? 'Unknown error'), 500)
})

export function register() {
  return { ...config, route, cached: true }
}
