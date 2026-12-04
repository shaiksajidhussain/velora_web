// Captures the live phone for every layout and option, from the native definitions:
// node scripts/verify.mjs <outdir> <base-url>
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const [out = 'shots/verify', base = 'http://localhost:4317/'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const sets = {
  home: ['signature', 'nativeElegance', 'cinematic', 'mosaicFlow', 'editorialStudio', 'coverStories', 'compactDaily', 'modularBento', 'artistFirst', 'coverflow',
    'galleryWall', 'recordCrate', 'cardDeck', 'polaroidWall', 'radioDial', 'timeline', 'mixtape', 'filmStrip', 'bookshelf', 'ticketStubs'],
  player: ['cinematic', 'classic', 'vinyl', 'glass', 'essentialOLED', 'fullBleed', 'typographyFirst', 'hiFiStudio', 'lyricsFirst', 'queueFocus', 'orbitGlass', 'portraitCinema', 'softTouch'],
  library: ['standard', 'auroraGlass', 'mosaicFlow', 'liquidGlass', 'posterWall', 'index'],
  pack: ['essential', 'oled', 'editorial', 'cinema', 'studio', 'liquid', 'soft', 'aurora', 'blush', 'lavender', 'coast', 'nordic', 'chrome', 'stage'],
}
const only = process.env.ONLY?.split(',')
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const TITLES = { essential: 'Essential', oled: 'OLED', editorial: 'Editorial', cinema: 'Cinema', studio: 'Studio', liquid: 'Liquid', soft: 'Soft',
  aurora: 'Aurora', blush: 'Blush', lavender: 'Lavender', coast: 'Coast', nordic: 'Nordic', chrome: 'Chrome', stage: 'Stage' }
async function shot(name, look, screen, pack) {
  await page.goto(`${base}?look=${b64(look)}#/playground`, { waitUntil: 'networkidle' })
  if (pack) await page.locator('.panel .tile').filter({ has: page.locator('.t', { hasText: new RegExp(`^${TITLES[pack]}$`) }) }).first().click()
  if (screen) await page.getByRole('group', { name: 'Screens' }).getByRole('button', { name: screen, exact: true }).click()
  await page.waitForTimeout(700)
  await page.locator('.phone-host').first().screenshot({ path: `${out}/${name}.png` })
}
for (const [kind, ids] of Object.entries(sets)) {
  if (only && !only.includes(kind)) continue
  for (const id of ids) {
    for (const platform of process.env.BOTH ? ['ios', 'android'] : ['ios']) {
      const screen = kind === 'player' ? 'Now Playing' : kind === 'library' ? 'Library' : process.env.SCREEN
      if (kind === 'pack') await shot(`${kind}-${id}-${platform}`, { platform }, screen, id)
      else await shot(`${kind}-${id}-${platform}`, { platform, [kind]: id }, screen)
    }
  }
}
await browser.close()
console.log(errors.length ? 'ERRORS\n' + [...new Set(errors)].join('\n') : 'no page errors')
