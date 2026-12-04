// Screenshots for verification: node scripts/shots.mjs <outdir> [name=url@WxH[#action]...]
import { chromium } from 'playwright-core'
const [out = 'shots', ...specs] = process.argv.slice(2)
const exe = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await chromium.launch({ executablePath: exe, headless: true })
const errors = []
for (const spec of specs) {
  const [name, rest] = spec.split('=')
  const [url, size] = rest.split('@')
  const [dims, ...actions] = size.split('#')
  const [w, h] = dims.split('x').map(Number)
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
  await page.goto(url, { waitUntil: 'networkidle' })
  for (const act of actions) {
    const [kind, arg] = act.split(':')
    if (kind === 'click') await page.getByRole('button', { name: decodeURIComponent(arg), exact: true }).first().click()
    if (kind === 'tab') await page.getByRole('tab', { name: decodeURIComponent(arg), exact: true }).click()
    if (kind === 'text') await page.getByText(decodeURIComponent(arg), { exact: true }).first().click()
    if (kind === 'scroll') await page.evaluate((y) => window.scrollTo(0, +y), arg)
    if (kind === 'wait') await page.waitForTimeout(+arg)
    if (kind === 'eval') await page.evaluate(decodeURIComponent(arg))
  }
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: process.env.FULL === '1' })
  await page.close()
}
await browser.close()
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors')
