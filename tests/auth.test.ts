import { describe, expect, it } from 'vitest'

import app from '../src/index'

describe('Bearer authentication', () => {
  const env = { API_BEARER_TOKEN: 'test-token' }

  it.each(['/api/prices', '/api/prices/example/history', '/api/news', '/api/news/investor-id'])(
    'protects %s',
    async (path) => {
      expect((await app.request(path, {}, env)).status).toBe(401)

      expect(
        (await app.request(path, { headers: { Authorization: 'Bearer wrong' } }, env)).status,
      ).toBe(401)
    },
  )

  it('accepts the configured token', async () => {
    const res = await app.request(
      '/api/prices',
      { headers: { Authorization: 'Bearer test-token' } },
      env,
    )

    expect(res.status).toBe(200)
  })

  it('fails closed when the token is missing or empty', async () => {
    expect((await app.request('/api/prices', {}, {})).status).toBe(503)
    expect((await app.request('/api/news', {}, { API_BEARER_TOKEN: '' })).status).toBe(503)
  })

  it('keeps documentation public', async () => {
    expect((await app.request('/api/docs/json')).status).toBe(200)
  })

  it('documents Bearer authentication for protected operations only', async () => {
    const doc = (await (await app.request('/api/docs/json')).json()) as {
      components: { securitySchemes: Record<string, unknown> }
      paths: Record<string, Record<string, { security?: unknown }>>
    }

    expect(doc.components.securitySchemes.BearerAuth).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    })

    for (const [path, methods] of Object.entries(doc.paths)) {
      for (const operation of Object.values(methods)) {
        if (
          path === '/api/prices' ||
          path.startsWith('/api/prices/') ||
          path === '/api/news' ||
          path.startsWith('/api/news/')
        ) {
          expect(operation.security).toEqual([{ BearerAuth: [] }])
        } else {
          expect(operation.security).toBeUndefined()
        }
      }
    }
  })
})
