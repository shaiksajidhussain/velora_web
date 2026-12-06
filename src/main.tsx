import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// After a new deploy, a tab that was already open still asks for the old file names, which no longer
// exist. Load the new site once instead of showing a broken page (never twice in a row: no loop).
addEventListener('vite:preloadError', (e) => {
  e.preventDefault()
  const last = Number(sessionStorage.getItem('velora.reloaded') ?? 0)
  if (Date.now() - last < 30_000) return
  sessionStorage.setItem('velora.reloaded', String(Date.now()))
  location.reload()
})
