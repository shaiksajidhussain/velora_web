// Drives every interactive control and checks the result. node scripts/interact.mjs <url>
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
const base = process.argv[2] ?? 'http://localhost:4317/'
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] })
const p = await ctx.newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
let pass = 0, fail = 0
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`) }
const phone = () => p.locator('.phone-host').first()
const sheet = () => phone().locator('.sheet')

await p.goto(base + '#/playground', { waitUntil: 'networkidle' })
// Tab bar navigation inside the phone.
for (const [tab, text] of [['Explore', 'Moods & Genres'], ['Library', 'Recently Added'], ['Home', 'Listen Now']]) {
  await phone().locator('nav').getByRole('button', { name: tab }).click()
  check(`tab bar: ${tab}`, await phone().getByText(text).first().isVisible())
}
await phone().getByRole('button', { name: 'Search', exact: true }).click()
await phone().getByLabel('Search the demo library').fill('bloom')
check('search: typing finds “Slow Bloom”', await phone().getByText('Slow Bloom').first().isVisible())
await phone().getByRole('button', { name: 'Cancel' }).click()
check('search: Cancel clears', (await phone().getByLabel('Search the demo library').inputValue()) === '')
await phone().getByRole('button', { name: 'Home' }).click()
await phone().getByRole('button', { name: 'Profile' }).click()
check('profile opens', await phone().getByText('Guest Listener').isVisible())
await phone().getByRole('button', { name: 'Settings' }).click()
check('settings opens', await phone().getByText('Demo sound').isVisible())

// Outside screen navigation.
for (const s of ['Explore', 'Library', 'Profile', 'Settings', 'Home']) {
  await p.getByRole('group', { name: 'Screens' }).getByRole('button', { name: s, exact: true }).click()
}
await p.waitForTimeout(300)
check('screen buttons return to Home', await phone().getByText('Listen Now').first().isVisible())

// Mini player → player, playback.
const title = async () => (await phone().locator('.mini .ell').first().innerText()).trim()
const t0 = await title()
await phone().locator('.mini').click()
await p.waitForTimeout(500)
check('mini player expands to Now Playing', await sheet().evaluate((e) => e.classList.contains('open')))
await sheet().getByRole('button', { name: 'Play', exact: true }).first().click()
await p.waitForTimeout(1300)
check('play: button becomes Pause', await sheet().getByRole('button', { name: 'Pause', exact: true }).first().isVisible())
const pos1 = Number(await sheet().getByRole('slider', { name: 'Song position' }).first().getAttribute('aria-valuenow'))
await p.waitForTimeout(1200)
const pos2 = Number(await sheet().getByRole('slider', { name: 'Song position' }).first().getAttribute('aria-valuenow'))
check('position advances while playing', pos2 > pos1, `${pos1}s → ${pos2}s`)
await sheet().getByRole('button', { name: 'Pause', exact: true }).first().click()
check('pause', await sheet().getByRole('button', { name: 'Play', exact: true }).first().isVisible())
const bar = sheet().getByRole('slider', { name: 'Song position' }).first()
const box = await bar.boundingBox()
await p.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2)
const seekTo = Number(await bar.getAttribute('aria-valuenow')), max = Number(await bar.getAttribute('aria-valuemax'))
check('seek by tapping the bar', Math.abs(seekTo / max - 0.75) < 0.05, `${seekTo}/${max}`)
await sheet().getByRole('button', { name: 'Next', exact: true }).first().click()
await p.waitForTimeout(300)
const tNext = await sheet().locator('.ell').nth(1).innerText()
check('next track changes the song', !tNext.includes(t0), tNext)
await sheet().getByRole('button', { name: 'Previous', exact: true }).first().click()
await sheet().getByRole('button', { name: 'Shuffle', exact: true }).first().click()
check('shuffle toggles', (await sheet().getByRole('button', { name: 'Shuffle', exact: true }).first().innerHTML()).includes('var(--accent)'))
await sheet().getByRole('button', { name: /^Repeat/ }).first().click()
check('repeat cycles to all', await sheet().getByRole('button', { name: 'Repeat all' }).first().isVisible())
await sheet().getByRole('button', { name: /favourites/ }).first().click()
check('favourite toggles', (await sheet().getByRole('button', { name: /favourites/ }).first().getAttribute('aria-pressed')) !== null)
const vol = sheet().getByLabel('Volume')
await vol.fill('0.2')
check('volume', (await vol.inputValue()) === '0.2')
await sheet().getByRole('button', { name: 'Lyrics', exact: true }).first().click()
check('lyrics pane', await sheet().getByText('Back to player').isVisible())
await sheet().getByRole('button', { name: 'Back to player' }).click()
await sheet().getByRole('button', { name: 'Queue', exact: true }).first().click()
check('queue pane', await sheet().getByText('Up Next').isVisible())
const qFirst = await sheet().locator('.pane .ell').nth(2).innerText()
await sheet().locator('.pane').getByRole('button').filter({ hasText: qFirst }).first().click()
await p.waitForTimeout(300)
check('queue: tap plays that song', (await sheet().locator('.pane .ell').first().innerText()).includes(qFirst), qFirst)
await sheet().getByRole('button', { name: 'Back to player' }).click()
await sheet().getByRole('button', { name: 'Player appearance' }).click()
await sheet().getByRole('button', { name: 'Vinyl Studio' }).click()
check('player appearance menu switches layout', await sheet().locator('.record').isVisible())
await sheet().getByRole('button', { name: 'Done' }).click()
await sheet().getByRole('button', { name: 'Pause', exact: true }).first().click().catch(() => {})
await sheet().getByRole('button', { name: 'Close player' }).click()
await p.waitForTimeout(500)
check('player collapses', !(await sheet().evaluate((e) => e.classList.contains('open'))))

// Panel → preview.
await p.getByRole('tab', { name: 'Home' }).click()
await p.locator('.panel .tile').filter({ hasText: 'Radio Dial' }).click()
check('Home layout pick updates the phone', await phone().getByText('101.4').isVisible())
await p.getByRole('tab', { name: 'Theme' }).click()
await p.locator('.panel .tile').filter({ hasText: 'Porcelain' }).first().click()
const canvas = await phone().locator('.screen').evaluate((e) => getComputedStyle(e).getPropertyValue('--canvas'))
check('theme pick updates the phone', canvas.trim() === '#FAFAF8', canvas)
await p.getByRole('tab', { name: 'Packs' }).click()
await p.locator('.panel .tile').filter({ hasText: /^Nordic/ }).click()
check('pack: whole look changes (Compact Daily home)', await phone().getByText('Today').first().isVisible())

// Save, share, reset.
await p.getByRole('button', { name: 'Save', exact: true }).click()
check('save locally', (await p.evaluate(() => localStorage.getItem('velora.web.appearance.v1')))?.includes('compactDaily'))
await p.getByRole('button', { name: 'Share link' }).click()
const link = await p.evaluate(() => navigator.clipboard.readText())
const p2 = await ctx.newPage()
await p2.evaluate(() => localStorage.clear()).catch(() => {})
await p2.goto(link, { waitUntil: 'networkidle' })
check('shared link opens the same look', await p2.locator('.phone-host').first().getByText('Today').first().isVisible())
await p2.close()
await p.getByRole('button', { name: 'Reset' }).click()
check('reset', await phone().getByText('Albums & singles').first().isVisible())

// Export a pack, then import it back.
p.once('dialog', (d) => d.accept('Test Pack'))
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export pack' }).click()])
const file = await dl.path()
const json = JSON.parse(readFileSync(file, 'utf8'))
check('export: velora.appearance v1 with a pack', json.kind === 'velora.appearance' && json.version === 1 && json.packs[0].name === 'Test Pack')
await p.locator('input[type=file]').setInputFiles(file)
await p.waitForTimeout(400)
check('import: the exported file reads back', await p.getByRole('status').innerText().then((t) => t.startsWith('Imported')))

// Compare and full screen.
await p.getByRole('button', { name: 'Compare' }).click()
await p.waitForTimeout(600)
check('compare shows two phones', (await p.locator('.phone-host').count()) >= 2)
check('compare players opens Now Playing on both', (await p.locator('.sheet.open').count()) === 2)
await p.getByRole('button', { name: 'Compare' }).click()
await p.getByRole('button', { name: 'Full screen' }).click()
check('full screen', await p.getByRole('dialog', { name: 'Full-screen preview' }).isVisible())
await p.keyboard.press('Escape')
check('Escape closes full screen', !(await p.getByRole('dialog').isVisible().catch(() => false)))

// Platform.
await p.getByRole('group', { name: 'Platform' }).first().getByRole('button', { name: 'Android' }).click()
check('Android: five tabs with Radio', await phone().locator('nav').getByRole('button', { name: 'Radio' }).isVisible())

// Theme Studio export → import.
await p.goto(base + '#/studio', { waitUntil: 'networkidle' })
await p.locator('.tile').filter({ hasText: 'Cherry Noir' }).click()
const [dl2] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export', exact: true }).click()])
const tj = JSON.parse(readFileSync(await dl2.path(), 'utf8'))
check('studio export: a theme with all fields', tj.themes[0].name === 'Cherry Noir' && Object.keys(tj.themes[0]).length === 16)
await p.getByRole('button', { name: /Save to My Themes/ }).click()
await p.getByRole('button', { name: 'Duplicate' }).click()
check('studio save + duplicate', (await p.evaluate(() => JSON.parse(localStorage.getItem('velora.web.themes.v1')).length)) === 2)

await b.close()
console.log(`\n${pass} passed, ${fail} failed${errors.length ? '\nPAGE ERRORS:\n' + errors.join('\n') : ', no page errors'}`)
process.exit(fail || errors.length ? 1 : 0)
