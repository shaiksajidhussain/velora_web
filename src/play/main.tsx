import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles.css'
import './play.css'
import { Shell } from './Shell'
import { enableMouseDragScroll } from './dragscroll'
import { tabOptions } from '../phone/parts'
import { appearanceStore, saveLocally } from '../engine/appearance'

// Every appearance change is kept on this device (the website saves only when asked; an app should just remember).
let saveT = 0
appearanceStore.subscribe(() => { clearTimeout(saveT); saveT = window.setTimeout(saveLocally, 250) })
addEventListener('pagehide', saveLocally)

tabOptions.radio = true
enableMouseDragScroll()
createRoot(document.getElementById('root')!).render(<StrictMode><Shell /></StrictMode>)

// Test hook for the local checks (dev server only; never present in a production build).
if (import.meta.env.DEV) Promise.all([import('./player'), import('./content'), import('./engine'), import('./data')]).then(([pl, c, en, da]) => { (window as any).__t = { ...pl, E: en, searchAll: da.searchAll, upsert: c.upsert, trackById: c.trackById, lyricsFor: c.lyricsFor, lyricsState: c.lyricsState } })
if (import.meta.env.DEV) import('../engine/appearance').then((m) => { (window as any).__setAppearance = m.setAppearance; (window as any).__applyPack = m.applyPack; import('../engine/definitions').then((d) => { (window as any).__defs = d }) })

// A cover that fails to load (CDN hiccup, rate limit) becomes a plain tile instead of a broken-image icon.
const TILE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#2a2a32"/><circle cx="5" cy="5" r="2" fill="#555563"/><circle cx="5" cy="5" r=".6" fill="#2a2a32"/></svg>')
addEventListener('error', (e) => { const t = e.target; if (t instanceof HTMLImageElement && t.src !== TILE) t.src = TILE }, true)
