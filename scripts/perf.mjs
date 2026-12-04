// Main-thread cost of the site: idle, while playing, and while scrolling. node scripts/perf.mjs <url>
import { chromium } from 'playwright-core'
const base = process.argv[2] ?? 'http://localhost:4317/'
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.split('\n').slice(0, 4).join(' / ')))
p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 400)))
const cdp = await p.context().newCDPSession(p)
await cdp.send('Performance.enable')
const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
async function window(label, ms, during) {
  const a = await metric()
  const t0 = Date.now()
  if (during) await during()
  const left = ms - (Date.now() - t0)
  if (left > 0) await p.waitForTimeout(left)
  const z = await metric()
  const secs = (z.Timestamp - a.Timestamp)
  console.log(`${label.padEnd(34)} main-thread busy ${(100 * (z.TaskDuration - a.TaskDuration) / secs).toFixed(1).padStart(5)}%   script ${(1000 * (z.ScriptDuration - a.ScriptDuration) / secs).toFixed(0).padStart(4)} ms/s   layout ${(1000 * (z.LayoutDuration - a.LayoutDuration) / secs).toFixed(0).padStart(3)} ms/s   heap ${(z.JSHeapUsedSize / 1048576).toFixed(1)} MB`)
}
const t = Date.now()
await p.goto(base, { waitUntil: 'load' })
console.log(`homepage load ${Date.now() - t} ms (local preview server)`)
await p.waitForTimeout(1500)
await window('homepage idle, 5 s', 5000)
await p.locator('.phone-host').first().getByRole('button', { name: 'Play' }).first().click()
await p.waitForTimeout(500)
await window('homepage playing, 5 s', 5000)
// Frame times while scrolling the whole homepage.
const frames = await p.evaluate(async () => {
  const times = []
  let last = performance.now()
  let run = true
  const tick = (now) => { times.push(now - last); last = now; if (run) requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  const H = document.body.scrollHeight
  for (let y = 0; y < H; y += 40) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 16)) }
  run = false
  times.sort((a, b) => a - b)
  const pct = (q) => times[Math.floor(q * (times.length - 1))]
  return { n: times.length, p50: pct(0.5), p95: pct(0.95), over33: times.filter((x) => x > 33.4).length }
})
console.log(`scroll homepage: ${frames.n} frames, median ${frames.p50.toFixed(1)} ms, p95 ${frames.p95.toFixed(1)} ms, ${frames.over33} frames over 33 ms`)
await p.getByRole('button', { name: 'Pause' }).first().click().catch(() => {})
await p.goto(base + '#/playground', { waitUntil: 'load' })
await p.waitForTimeout(1500)
await window('playground idle, 5 s', 5000)
await p.locator('.phone-host .mini').first().click()
await p.locator('.phone-host').first().getByRole('button', { name: 'Play' }).first().click()
await window('playground playing (player open), 5 s', 5000)
await b.close()
