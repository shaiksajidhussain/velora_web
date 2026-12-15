// Real-cover replacement for src/demo/artwork.ts. A cover is the provider's image; while it loads, or if it can't, a themed placeholder.
import { ARTISTS, trackById } from './content'
const cache = new Map<string, string>()
const uri = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
function placeholder(bg: string, accent: string, wash: string) {
  const k = bg + accent; const hit = cache.get(k); if (hit) return hit
  const out = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${wash}"/><stop offset="1" stop-color="${bg}"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="300" r="150" fill="${accent}" opacity=".85"/><circle cx="300" cy="300" r="40" fill="${bg}"/></svg>`)
  cache.set(k, out); return out
}
export function cover(trackId: string, _label?: string): string { const t = trackById(trackId); return t.art ?? placeholder(t.palette.bg, t.palette.accent, t.palette.wash) }
export function portrait(artistId: string): string {
  const a = ARTISTS.find((x) => x.id === artistId); const h = a?.hue ?? 200
  return placeholder(`hsl(${h},35%,12%)`, `hsl(${h},80%,65%)`, `hsl(${h},40%,30%)`)
}
export const itemArt = (it: { track: string; kind: string; artist?: string; title: string }) => (it.kind === 'artist' && it.artist ? portrait(it.artist) : cover(it.track))
