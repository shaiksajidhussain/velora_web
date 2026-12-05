// Serves /api/* and /source.json from the Vite dev server (`npm run dev`), so the website, the
// dashboard and the apps (pointed at this machine) can be tried without deploying. With
// OTA_FIXTURE_DIR set, releases come from that folder and its binaries are served at
// /ota-fixtures/<platform>/<file>, so a full update can be tested with nothing published.
import type { Plugin } from 'vite'
import { createReadStream, statSync } from 'node:fs'
import { join, normalize } from 'node:path'

export function veloraApi(): Plugin {
  return {
    name: 'velora-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
        const fixtures = process.env.OTA_FIXTURE_DIR
        if (fixtures && url.pathname.startsWith('/ota-fixtures/')) {
          const file = normalize(join(fixtures, url.pathname.slice('/ota-fixtures/'.length)))
          if (!file.startsWith(normalize(fixtures))) { res.statusCode = 403; return res.end() }
          try {
            const size = statSync(file).size
            // Ranges, so an interrupted download can resume as it would from GitHub.
            const range = /bytes=(\d+)-/.exec(req.headers.range ?? '')
            const start = range ? Number(range[1]) : 0
            if (start >= size) { res.statusCode = 416; return res.end() }
            res.setHeader('accept-ranges', 'bytes')
            res.setHeader('content-type', 'application/octet-stream')
            res.setHeader('content-length', String(size - start))
            if (range) { res.statusCode = 206; res.setHeader('content-range', `bytes ${start}-${size - 1}/${size}`) }
            createReadStream(file, { start }).pipe(res)
            return
          } catch { res.statusCode = 404; return res.end() }
        }
        const { ROUTES } = (await server.ssrLoadModule('/server/routes.ts')) as typeof import('./routes.js')
        const route = ROUTES[url.pathname]
        if (!route) return next()
        const handler = route[req.method ?? 'GET']
        if (!handler) { res.statusCode = 405; return res.end() }
        const chunks: Buffer[] = []
        for await (const c of req) chunks.push(c as Buffer)
        const headers = new Headers()
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
        const body = chunks.length && req.method !== 'GET' ? Buffer.concat(chunks) : undefined
        const response = await handler(new Request(url, { method: req.method, headers, body }))
        res.statusCode = response.status
        response.headers.forEach((v: string, k: string) => res.setHeader(k, v))
        res.end(Buffer.from(await response.arrayBuffer()))
      })
    },
  }
}
