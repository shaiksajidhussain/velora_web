// Builds VELORA Web (/play) from the same renderers as the website's Playground, with three modules
// swapped for real-data versions (content, artwork, player). The marketing site is not touched.
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { handlePlay } from './server/play/official.ts'

const SWAP: Record<string, string> = { 'src/demo/content': 'src/play/content.ts', 'src/demo/artwork': 'src/play/artwork.ts', 'src/engine/player': 'src/play/player.ts', 'src/App': 'src/play/appStub.ts', 'src/phone/stats': 'src/play/stats.ts' }
function swap(): Plugin {
  return {
    name: 'play-swap', enforce: 'pre',
    async resolveId(source, importer, opts) {
      if (!importer || importer.includes('/src/play/') || !source.startsWith('.')) return null
      const r = await this.resolve(source, importer, { ...opts, skipSelf: true })
      if (!r) return null
      const rel = r.id.replace(resolve(import.meta.dirname) + '/', '').replace(/\.(ts|tsx)$/, '')
      return SWAP[rel] ? resolve(import.meta.dirname, SWAP[rel]) : null
    },
  }
}
/** Local /api/play. Production uses the official key only; the unofficial adapter exists for dev when PLAY_DEV_UNOFFICIAL=1. */
type Mw = { use: (path: string, fn: (req: any, res: any) => void) => void }
function mount(middlewares: Mw) {
  middlewares.use('/api/play', async (req, res) => {
    const u = new URL(req.url ?? '/', 'http://x')
    let adapter
    if (process.env.PLAY_DEV_UNOFFICIAL === '1' && !process.env.YOUTUBE_API_KEY) {
      const m = await import(pathToFileURL(resolve(import.meta.dirname, 'poc/play/dev-adapter.mjs')).href); adapter = m.adapter
    }
    const g = (k: string) => u.searchParams.get(k) ?? ''
    const alt = { title: g('title'), artist: g('artist'), duration: +g('duration') || 0, exclude: g('exclude') }
    const r = await handlePlay(g('op'), g('q'), g('region') || 'US', process.env.YOUTUBE_API_KEY, adapter, alt)
    res.statusCode = r.status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(r.body))
  })
}
function api(): Plugin {
  return { name: 'play-api', configureServer(server) { mount(server.middlewares) }, configurePreviewServer(server) { mount(server.middlewares) } }
}
export default defineConfig({
  root: resolve(import.meta.dirname, 'play'),
  plugins: [swap(), react(), api()],
  resolve: { alias: { '@src': resolve(import.meta.dirname, 'src') } },
  base: './',
  build: { target: 'es2022', outDir: resolve(import.meta.dirname, 'dist/play'), emptyOutDir: true },
  preview: { host: true, port: 5301 },
  server: { host: true, port: 5300, fs: { allow: [resolve(import.meta.dirname)] } },
})
