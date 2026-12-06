/**
 * Counts page views and download clicks, so the admin can see how many people visit and download.
 * Only a count goes out: which app, which event. No cookie, no id, no IP is sent or kept, and a
 * browser that asks not to be tracked is left alone. A failure is ignored: the page never waits on it.
 */
const API_URL = (import.meta.env.VITE_DOWNLOADS_API as string | undefined) ?? 'https://inkube.vercel.app'

type Event = 'view' | 'download_ios' | 'download_android'

function send(event: Event) {
  if (typeof navigator === 'undefined' || navigator.doNotTrack === '1') return
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return   // development isn't a visit
  try {
    void fetch(`${API_URL}/v1/public/track`, {
      method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app: 'velora', event }),
    }).catch(() => undefined)
  } catch { /* the counter is optional */ }
}

let lastView: string | null = null   // null, not '': the home page's route is the empty string
/** One view per page the visitor opens (the admin page doesn't count). */
export function trackView(route: string) {
  if (route === 'admin' || route === lastView) return
  lastView = route
  send('view')
}

/** One click on a download button for this platform. */
export function trackDownload(platform: 'ios' | 'android') { send(platform === 'ios' ? 'download_ios' : 'download_android') }
