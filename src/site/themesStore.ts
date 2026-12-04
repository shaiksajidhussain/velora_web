// The person's own themes, kept in this browser (as the apps keep theirs on the device).
import { useSyncExternalStore } from 'react'
import type { CustomTheme } from '../engine/definitions'
import { sanitiseTheme } from '../engine/archive'

const KEY = 'velora.web.themes.v1'
let themes: CustomTheme[] = (() => {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as CustomTheme[]).map(sanitiseTheme) } catch { return [] }
})()
const ls = new Set<() => void>()
function commit(next: CustomTheme[]) {
  themes = next
  localStorage.setItem(KEY, JSON.stringify(themes))
  ls.forEach((l) => l())
}

export const useThemes = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, () => themes, () => themes)
export const addThemes = (ts: CustomTheme[]) => commit([...themes, ...ts])
export const upsertTheme = (t: CustomTheme) => commit(themes.some((x) => x.id === t.id) ? themes.map((x) => (x.id === t.id ? t : x)) : [...themes, t])
export const deleteTheme = (id: string) => commit(themes.filter((t) => t.id !== id))
