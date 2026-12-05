// Where releases come from: GitHub (production) or a fixture folder (local tests, no network).
// GitHub answers are cached in memory with their ETag, so a warm function revalidates with a
// conditional request (which doesn't count against the rate limit when nothing changed), and a
// failed request falls back to the last good answer rather than taking the update service down.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  type Announcement, type GitHubRelease, type OtaConfig, type Platform, type Release, type ReleaseMeta,
  DEFAULT_CONFIG, META_ASSET, effectiveMeta, metaProblems, releaseProblems, sanitiseAnnouncements, sanitiseConfig, toRelease,
} from './model.js'

export const OWNER = process.env.OTA_OWNER || 'shaiksajidhussain'
export const REPOS: Record<Platform, string> = {
  android: process.env.OTA_REPO_ANDROID || 'velora-android',
  ios: process.env.OTA_REPO_IOS || 'velora',
}
export const WEB_REPO = process.env.OTA_REPO_WEB || 'velora_web'
// Read on use, not at load, so tests and the dev server can set them first.
const fixturesDir = () => process.env.OTA_FIXTURE_DIR || ''
const token = () => process.env.GITHUB_TOKEN || ''

export const usingFixtures = () => !!fixturesDir()
export const hasToken = () => !!token()

function ghHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'velora-ota',
    ...(token() ? { authorization: `Bearer ${token()}` } : {}), ...extra,
  }
}

interface Cached<T> { etag?: string; value: T; at: number }
const listCache = new Map<string, Cached<GitHubRelease[]>>()
const metaCache = new Map<string, ReleaseMeta | { error: string }>()
export const stats = { githubCalls: 0, notModified: 0, staleServed: 0, lastError: '' as string, lastErrorAt: '' as string, rateRemaining: null as number | null }

function noteError(e: unknown) { stats.lastError = e instanceof Error ? e.message : String(e); stats.lastErrorAt = new Date().toISOString() }

/** All releases of a repository, drafts included when the token can see them. */
export async function githubReleases(platform: Platform): Promise<GitHubRelease[]> {
  if (fixturesDir()) return JSON.parse(await readFile(join(fixturesDir(), platform, 'releases.json'), 'utf8')) as GitHubRelease[]
  const key = platform
  const cached = listCache.get(key)
  // Within 60 s a warm function answers from memory without asking GitHub at all.
  if (cached && Date.now() - cached.at < 60_000) return cached.value
  try {
    stats.githubCalls++
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPOS[platform]}/releases?per_page=50`, {
      headers: ghHeaders(cached?.etag ? { 'if-none-match': cached.etag } : {}), signal: AbortSignal.timeout(8000),
    })
    const remaining = res.headers.get('x-ratelimit-remaining')
    if (remaining) stats.rateRemaining = Number(remaining)
    if (res.status === 304 && cached) { stats.notModified++; cached.at = Date.now(); return cached.value }
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${REPOS[platform]} releases`)
    const value = (await res.json()) as GitHubRelease[]
    listCache.set(key, { etag: res.headers.get('etag') ?? undefined, value, at: Date.now() })
    return value
  } catch (e) {
    noteError(e)
    if (cached) { stats.staleServed++; return cached.value }
    throw e
  }
}

/** A release's velora-release.json. Assets never change in place, so it is cached by id and date. */
export async function readMeta(platform: Platform, gh: GitHubRelease): Promise<ReleaseMeta | { error: string }> {
  const asset = gh.assets.find((a) => a.name === META_ASSET)
  if (!asset) return { error: `missing ${META_ASSET}` }
  const key = `${platform}:${asset.id}:${asset.updated_at}`
  const hit = metaCache.get(key)
  if (hit) return hit
  let result: ReleaseMeta | { error: string }
  try {
    let text: string
    if (fixturesDir()) text = await readFile(join(fixturesDir(), platform, 'assets', String(asset.id)), 'utf8')
    else {
      stats.githubCalls++
      const res = await fetch(asset.url, { headers: ghHeaders({ accept: 'application/octet-stream' }), signal: AbortSignal.timeout(8000) })
      if (!res.ok) throw new Error(`GitHub ${res.status} for ${META_ASSET}`)
      const buf = await res.arrayBuffer()
      if (buf.byteLength > 256 * 1024) throw new Error(`${META_ASSET} is too large`)
      text = new TextDecoder().decode(buf)
    }
    const parsed = JSON.parse(text)
    const problems = metaProblems(parsed, platform)
    result = problems.length ? { error: problems.join('; ') } : (parsed as ReleaseMeta)
  } catch (e) {
    noteError(e)
    // A transient failure isn't remembered: the next request tries again.
    return { error: e instanceof Error ? e.message : 'unreadable' }
  }
  metaCache.set(key, result)
  return result
}

export interface Checked { gh: GitHubRelease; release: Release | null; problems: string[] }

/** Every release with its verdict: offerable ones carry `release`, the rest their problems. */
export async function checkedReleases(platform: Platform, config: OtaConfig): Promise<Checked[]> {
  const list = await githubReleases(platform)
  return Promise.all(list.map(async (gh): Promise<Checked> => {
    if (gh.draft) return { gh, release: null, problems: ['draft'] }
    const raw = await readMeta(platform, gh)
    if ('error' in raw) return { gh, release: null, problems: releaseProblems(gh, null, platform, raw.error) }
    const meta = effectiveMeta(gh, raw, config)
    const problems = releaseProblems(gh, meta, platform)
    return { gh, release: problems.length ? null : toRelease(gh, meta, config), problems }
  }))
}

export async function offerable(platform: Platform, config: OtaConfig): Promise<Release[]> {
  return (await checkedReleases(platform, config)).flatMap((c) => (c.release ? [c.release] : []))
}

// MARK: Remote config and announcements (files in the website repository, edited by the dashboard)

const fileCache = new Map<string, Cached<unknown> & { sha?: string }>()

/** A JSON file from the website repository's main branch, with its blob sha for updates. */
export async function repoJson(path: string): Promise<{ value: unknown; sha?: string }> {
  if (fixturesDir()) {
    try { return { value: JSON.parse(await readFile(join(fixturesDir(), path), 'utf8')) } } catch { return { value: null } }
  }
  const cached = fileCache.get(path)
  if (cached && Date.now() - cached.at < 60_000) return { value: cached.value, sha: cached.sha }
  try {
    stats.githubCalls++
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${WEB_REPO}/contents/${path}?ref=main`, {
      headers: ghHeaders(cached?.etag ? { 'if-none-match': cached.etag } : {}), signal: AbortSignal.timeout(8000),
    })
    if (res.status === 304 && cached) { cached.at = Date.now(); return { value: cached.value, sha: cached.sha } }
    if (res.status === 404) { fileCache.set(path, { value: null, at: Date.now() }); return { value: null } }
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`)
    const body = (await res.json()) as { content: string; sha: string }
    const value = JSON.parse(Buffer.from(body.content, 'base64').toString('utf8'))
    fileCache.set(path, { value, sha: body.sha, etag: res.headers.get('etag') ?? undefined, at: Date.now() })
    return { value, sha: body.sha }
  } catch (e) {
    noteError(e)
    if (cached) return { value: cached.value, sha: cached.sha }
    return { value: null }
  }
}

export const CONFIG_PATH = 'ota/config.json'
export const ANNOUNCEMENTS_PATH = 'ota/announcements.json'

export async function loadConfig(): Promise<OtaConfig> {
  const { value } = await repoJson(CONFIG_PATH)
  return value == null ? DEFAULT_CONFIG : sanitiseConfig(value)
}

export async function loadAnnouncements(): Promise<Announcement[]> {
  return sanitiseAnnouncements((await repoJson(ANNOUNCEMENTS_PATH)).value)
}

/** Forgets cached answers (after the dashboard changes something). */
export function forget() { listCache.clear(); fileCache.clear() }

// MARK: Writes (dashboard only; need GITHUB_TOKEN with contents: write)

export async function github(method: string, path: string, body?: unknown): Promise<Response> {
  if (!token()) throw new Error('GITHUB_TOKEN is not set')
  stats.githubCalls++
  return fetch(`https://api.github.com${path}`, {
    method, headers: ghHeaders({ 'content-type': 'application/json' }), body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
}

export async function writeRepoJson(path: string, value: unknown, message: string): Promise<void> {
  fileCache.delete(path)
  const { sha } = await repoJson(path)
  const res = await github('PUT', `/repos/${OWNER}/${WEB_REPO}/contents/${path}`, {
    message, content: Buffer.from(JSON.stringify(value, null, 2) + '\n').toString('base64'), branch: 'main', ...(sha ? { sha } : {}),
  })
  if (!res.ok) throw new Error(`GitHub ${res.status} writing ${path}`)
  fileCache.delete(path)
}
