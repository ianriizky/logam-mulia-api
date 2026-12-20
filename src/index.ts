import type { Bindings } from './types'

import { OpenAPIHono } from '@hono/zod-openapi'
import { Scalar } from '@scalar/hono-api-reference'
import { bearerAuth } from 'hono/bearer-auth'
import { cors } from 'hono/cors'

import healthRoute from './features/health'
import rootRoute from './features/root'
import { createErrorResponse, getHistoryBySource } from './lib'
import { registerPriceFeatures } from './lib/feature-registry'
import { registerNewsFeatures } from './lib/news-registry'
import { listSourcesRoute, historyRoute } from './lib/openapi-helpers'

const app = new OpenAPIHono<{ Bindings: Bindings }>()

app.openAPIRegistry.registerComponent('securitySchemes', 'BearerAuth', {
  type: 'http',
  scheme: 'bearer',
  description: 'Token statis dari API_BEARER_TOKEN.',
})

app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  }),
)

app.use('/api/prices/*', async (c, next) => {
  if (!c.env?.API_BEARER_TOKEN) return c.json({ error: 'Authentication is not configured' }, 503)
  return bearerAuth<{ Bindings: Bindings }>({ token: c.env.API_BEARER_TOKEN })(c, next)
})

app.use('/api/news/*', async (c, next) => {
  if (!c.env?.API_BEARER_TOKEN) return c.json({ error: 'Authentication is not configured' }, 503)
  return bearerAuth<{ Bindings: Bindings }>({ token: c.env.API_BEARER_TOKEN })(c, next)
})

app.route('/', rootRoute)
app.route('/health', healthRoute)

const SOURCES = registerPriceFeatures(app)

registerNewsFeatures(app)

app.openapi(listSourcesRoute, (c) => {
  return c.json({ data: SOURCES })
})

const SUPPORTED_SOURCES = new Set(SOURCES.map((s) => s.name))

const sourceByName = new Map(SOURCES.map((s) => [s.name, s]))

app.get('/api/prices/:source/history', async (c) => {
  const source = c.req.param('source')

  if (!SUPPORTED_SOURCES.has(source)) {
    return c.json(createErrorResponse('Unknown source'), 404)
  }

  const result = await getHistoryBySource(c.env, source, {
    page: c.req.query('page'),
    length: c.req.query('length'),
    weight: c.req.query('weight'),
    material: c.req.query('material'),
    materialType: c.req.query('materialType'),
  })

  if (!result.success) {
    const statusCode = result.statusCode === 400 ? 400 : 500
    return c.json(createErrorResponse(result.error ?? 'Unknown error'), statusCode)
  }

  const info = sourceByName.get(source)

  const meta = {
    url: info?.url ?? `/api/prices/${source}`,
    displayName: info?.displayName,
    logo: info?.logo,
    favicon: info?.favicon ?? null,
    cover: info?.cover ?? null,
    urlHomepage: info?.urlHomepage,
  }

  return c.json({
    ...result,
    data: result.data?.map((item) => ({ ...item, ...meta })),
  })
})

app.openAPIRegistry.registerPath(historyRoute)

app.doc('/api/docs/json', (c) => ({
  openapi: '3.0.3',
  info: {
    title: 'Logam Mulia API',
    description:
      'API harga emas dan logam mulia dari berbagai sumber di Indonesia. Data discrape secara real-time dan di-cache per hari.',
    version: '1.0.0',
  },
  servers: [{ url: requestOrigin(c.req.url), description: 'Current' }],
  tags: [
    { name: 'System', description: 'Root & health check' },
    { name: 'Sources', description: 'Daftar & harga dari sumber logam mulia' },
    { name: 'History', description: 'Riwayat harga' },
    { name: 'News', description: 'Berita logam mulia' },
  ],
}))

function requestOrigin(href: string): string {
  const path = href.indexOf('/', href.indexOf('://') + 3)
  return path === -1 ? href : href.slice(0, path)
}

app.get('/api/docs', Scalar({ url: '/api/docs/json' }))

export default app
