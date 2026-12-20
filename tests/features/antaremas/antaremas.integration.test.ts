import { afterEach, describe, expect, it, vi } from 'vitest'

import app from '@/index'

afterEach(() => vi.unstubAllGlobals())

describe('Antaremas API', () => {
  it('reads denomination prices and applies the per-gram buyback only to 1 gram', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(`
			<table><tr><th>Ukuran</th><th>Harga Beli</th></tr>
			<tr><td>0.5 gram</td><td>Rp. 1.294.000</td></tr>
			<tr><td>1 gram</td><td>Rp. 2.480.000</td></tr>
			<tr><td>50 gram</td><td>Rp. 120.050.000</td></tr></table>
			<table><tr><th>Harga Buyback</th><th>Harga</th></tr>
			<tr><td>Buyback per 1 Gr</td><td>Rp. 2.230.000</td></tr>
			<tr><td>Buyback 50gr &amp; 100gr</td><td>Rp. 2.225.000</td></tr></table>`),
      ),
    )

    const response = await app.request('/api/prices/antaremas', undefined, {})
    expect(response.status).toBe(200)
    const options = vi.mocked(fetch).mock.calls[0][1]
    expect(new Headers(options?.headers).has('Accept-Encoding')).toBe(false)
    const body = await response.json()

    expect(body.data).toMatchObject([
      { weight: 0.5, sellPrice: 1294000, buybackPrice: null },
      { weight: 1, sellPrice: 2480000, buybackPrice: 2230000 },
      { weight: 50, sellPrice: 120050000, buybackPrice: null },
    ])
  })

  it('reports an error when the source no longer contains the price table', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html><body>Unavailable</body></html>')),
    )

    const response = await app.request('/api/prices/antaremas', undefined, {})
    expect(response.status).toBe(500)

    expect(await response.json()).toMatchObject({
      success: false,
      error: 'No prices found in page content',
    })
  })

  it('registers the source and its history and OpenAPI routes', async () => {
    const sources = await (await app.request('/api/prices')).json()

    expect(sources.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'antaremas' })]),
    )

    const docs = await (await app.request('/api/docs/json')).json()
    expect(docs.paths['/api/prices/antaremas']).toBeDefined()
    const history = await app.request('/api/prices/antaremas/history', undefined, {})
    expect(history.status).not.toBe(404)
  })
})
