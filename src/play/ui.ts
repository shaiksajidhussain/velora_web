// Tiny toast channel for the /play bundle (the marketing site's toast lives in App.tsx, which this bundle never loads).
import { useSyncExternalStore } from 'react'
let msg: string | null = null, t = 0
const ls = new Set<() => void>()
export const toast = (m: string) => { msg = m; ls.forEach((l) => l()); clearTimeout(t); t = window.setTimeout(() => { msg = null; ls.forEach((l) => l()) }, 3400) }
export const useToast = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, () => msg, () => null)

// ----- navigation state that screens and the shell share
export type Detail = { kind: 'playlist' | 'artist' | 'liked' | 'history'; id: string } | null
type Nav = { detail: Detail; menu: string | null; overlay: 'appearance' | 'studio' | null; seed: string }
let nav: Nav = { detail: null, menu: null, overlay: null, seed: '' }
const nls = new Set<() => void>()
export const setNav = (p: Partial<Nav>) => { nav = { ...nav, ...p }; nls.forEach((l) => l()) }
export const useNav = () => useSyncExternalStore((l) => { nls.add(l); return () => nls.delete(l) }, () => nav, () => nav)
