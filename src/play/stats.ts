// Real listening stats for the Home layouts that use them (see src/phone/stats.ts). Everything comes from this device's own history.
import { useStore } from './store'
import { trackById, hasTrack, itemFor } from './content'
import type { Month } from '../phone/stats'

export function useMonth(): Month | null {
  const d = useStore((s) => s)
  const mo = new Date().toISOString().slice(0, 7)
  const ms = Object.entries(d.listenMs).filter(([k]) => k.startsWith(mo)).reduce((n, [, v]) => n + v, 0)
  const ranked = Object.entries(d.trackMs).filter(([id]) => hasTrack(id)).sort((a, b) => b[1] - a[1])
  if (!ms && !ranked.length) return null
  const songs = ranked.slice(0, 12).map(([id, t]) => ({ item: itemFor(trackById(id)), plays: `${Math.max(1, Math.round(t / 60000))} min` }))
  const by = new Map<string, { ms: number; id: string }>()
  for (const [id, t] of ranked) { const n = trackById(id).artist.split(',')[0].trim(); if (!n) continue; const e = by.get(n); if (e) e.ms += t; else by.set(n, { ms: t, id }) }
  const artists = [...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, 8).map(([name, e]) => ({ id: 'ma:' + name, title: name, subtitle: `${Math.max(1, Math.round(e.ms / 60000))} min`, track: e.id, kind: 'album' as const }))
  return { minutes: Math.round(ms / 60000), songs, artists }
}
