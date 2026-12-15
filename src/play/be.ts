// Client for velora_be (the VELORA Web backend). Every call fails soft: when the backend is not reachable the callers fall back to what
// /play did before (Audius and LRCLIB straight from the browser), so the app never depends on it being up.
const env = (import.meta as any).env ?? {}
export const BE: string = (env.VITE_VELORA_BE ?? (env.DEV ? `http://${location.hostname}:8787` : 'https://velorabe.vercel.app')).replace(/\/$/, '')
export const beEnabled = !!BE

export type BeTrack = { id: string; provider: string; ref: string; title: string; artist: string; album?: string; art?: string; duration: number; explicit?: boolean; playback: 'full' | 'preview' | 'embed' | 'resolve'; language?: string }
export type BePlayback =
  | { kind: 'audio'; url: string; fullLength: true; verified: boolean; cors?: boolean; seekable?: boolean; expiresInSec?: number }
  | { kind: 'preview'; url: string; fullLength: false; seconds: number; cors?: boolean }
  | { kind: 'embed'; videoId: string }
export type BeProvider = { id: string; label: string; configured: boolean; needs?: string; playbackKind: string }
export type BeError = { status: number; code: string; message: string }

let lastError: BeError | null = null
export const lastBeError = () => lastError
export async function be<T>(path: string, timeoutMs = 12000): Promise<T | null> {
  if (!BE) return null
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const r = await fetch(BE + path, { signal: ctl.signal })
    const j = await r.json().catch(() => null)
    if (!r.ok) { lastError = { status: r.status, code: j?.error?.code ?? 'error', message: j?.error?.message ?? '' }; return null }
    lastError = null; return j as T
  } catch { lastError = { status: 0, code: 'offline', message: 'backend unreachable' }; return null } finally { clearTimeout(t) }
}
let providers: Promise<BeProvider[] | null> | null = null
export const beProviders = () => (providers ??= be<{ providers: BeProvider[] }>('/v1/providers').then((j) => j?.providers ?? null))
export const bePlayback = (id: string, region: string) => be<{ playback: BePlayback }>(`/v1/playback/${encodeURIComponent(id)}?region=${region}`, 15000).then((j) => j?.playback ?? null)

export type BeAudioChoice = { source: string; label: string; kind: 'full' | 'preview'; url: string; title: string; artist: string; duration: number; seconds?: number; cors: boolean; why: string; attribution?: string; expiresAt?: number }
export type BeResolution = { full: BeAudioChoice | null; preview: BeAudioChoice | null; embed?: { videoId: string; title: string; artist: string; duration: number; why: string } | null; tried: { source: string; kind: string; candidates: number; matched: boolean; note?: string }[] }
/** Asks the backend for authorised audio of this exact recording (full length if any, else a labelled preview). */
export const beResolve = (t: { title: string; artist: string; album?: string; duration: number; language?: string }, region: string, embed = false) =>
  be<BeResolution>(`/v1/audio/resolve?title=${encodeURIComponent(t.title)}&artist=${encodeURIComponent(t.artist)}&duration=${Math.round(t.duration)}&region=${region}${t.album ? `&album=${encodeURIComponent(t.album)}` : ''}${t.language ? `&language=${encodeURIComponent(t.language)}` : ''}${embed ? '&embed=1' : ''}`, 40000)
