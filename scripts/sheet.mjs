// A contact sheet of screenshots: node scripts/sheet.mjs <out.png> <cols> <files...>
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
const [out, cols, ...files] = process.argv.slice(2)
const imgs = files.map((f) => `<figure><img src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption>${basename(f, '.png')}</figcaption></figure>`).join('')
const html = `<body style="margin:0;background:#222;font:13px system-ui;color:#ddd"><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:10px;padding:10px">${imgs}</div>
<style>figure{margin:0}img{width:100%;display:block}figcaption{text-align:center;padding:3px}</style></body>`
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1800, height: 800 } })
await p.setContent(html)
await p.screenshot({ path: out, fullPage: true })
await b.close()
