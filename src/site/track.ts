/**
 * Counts page views and download clicks, so the admin can see how many people visit and download.
 * Only a count goes out: which app, which event. No cookie, no id, no IP is sent or kept, and a
 * browser that asks not to be tracked is left alone. A failure is ignored: the page never waits on it.
 *
 * A beacon is used because a click on a download starts a navigation, and a plain request can be
 * cancelled with it (Safari does). The body is text/plain so no CORS preflight is needed either.
 */
import { addDownload } from './counts'

const API_URL = (import.meta.env.VITE_DOWNLOADS_API as string | undefined) ?? 'https://inkube.vercel.app'

type Event = 'view' | 'download_ios' | 'download_android'

/** False for development and for a browser that asks not to be tracked. */
function allowed(): boolean {
  if (typeof navigator === 'undefined' || navigator.doNotTrack === '1') return false
  return location.hostname !== 'localhost' && location.hostname !== '127.0.0.1'
}

function send(event: Event) {
  const url = `${API_URL}/v1/public/track`
  const body = JSON.stringify({ app: 'velora', event })
  try {
    if (navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return
    void fetch(url, { method: 'POST', keepalive: true, headers: { 'content-type': 'text/plain;charset=UTF-8' }, body }).catch(() => undefined)
  } catch { /* the counter is optional */ }
}

let lastView: string | null = null   // null, not '': the home page's route is the empty string
/** One view per page the visitor opens (the admin page doesn't count). */
export function trackView(route: string) {
  if (route === 'admin' || route === lastView || !allowed()) return
  lastView = route
  send('view')
}

/** One click on a download button for this platform; the number on the page moves at once. */
export function trackDownload(platform: 'ios' | 'android') {
  if (!allowed()) return
  send(platform === 'ios' ? 'download_ios' : 'download_android')
  addDownload()
}
