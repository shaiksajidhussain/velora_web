// The update service end to end, from a fixture folder shaped like GitHub's answers.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { GitHubAsset, GitHubRelease, ReleaseMeta } from './model'

const dir = mkdtempSync(join(tmpdir(), 'velora-ota-'))
let nextId = 1000
const SHA = 'a'.repeat(64)
const SIGNER = 'b'.repeat(64)

function meta(platform: 'android' | 'ios', version: string, build: number, channel: ReleaseMeta['channel'], over: Partial<ReleaseMeta> = {}): ReleaseMeta {
  const ext = platform === 'android' ? 'apk' : 'ipa'
  return {
    schema: 1, platform, version, build, channel, date: `2026-12-0${Math.min(build, 9)}T10:00:00Z`, minOS: platform === 'android' ? '8.0' : '26.0',
    file: { name: `VELORA-${platform === 'android' ? 'Android' : 'iOS'}-${version}-${build}.${ext}`, size: 1000 + build, sha256: SHA },
    highlights: [`Build ${build}`], notes: `Notes for ${version}`,
    ...(platform === 'android' ? { android: { packageName: 'com.velora.music', signerSha256: SIGNER } } : { ios: { bundleIdentifier: 'com.velora.music', entitlements: ['com.apple.security.application-groups'], privacy: { NSMicrophoneUsageDescription: 'Mic' } } }),
    ...over,
  }
}

/** A GitHub release for `m`, written into the fixture folder; `bin` tweaks the binary asset. */
function release(platform: 'android' | 'ios', m: ReleaseMeta | null, opts: { tag?: string; draft?: boolean; prerelease?: boolean; bin?: Partial<GitHubAsset> | null; metaState?: string } = {}): GitHubRelease {
  const metaId = nextId++
  mkdirSync(join(dir, platform, 'assets'), { recursive: true })
  if (m) writeFileSync(join(dir, platform, 'assets', String(metaId)), JSON.stringify(m))
  const assets: GitHubAsset[] = []
  if (m) assets.push({ id: metaId, name: 'velora-release.json', size: 500, state: opts.metaState ?? 'uploaded', download_count: 0, browser_download_url: `https://example.test/${metaId}`, url: `https://api.example.test/${metaId}`, updated_at: '2026-12-01T00:00:00Z' })
  if (m && opts.bin !== null) assets.push({ id: nextId++, name: m.file.name, size: m.file.size, state: 'uploaded', download_count: 7, browser_download_url: `https://github.com/x/releases/download/v${m.version}/${m.file.name}`, url: '', updated_at: '2026-12-01T00:00:00Z', digest: `sha256:${SHA}`, ...opts.bin })
  return {
    id: nextId++, tag_name: opts.tag ?? `v${m?.version ?? '0.0.0'}${m && m.channel !== 'stable' ? `-${m.channel}.1` : ''}`, name: null, body: '',
    draft: opts.draft ?? false, prerelease: opts.prerelease ?? (m ? m.channel !== 'stable' : false), html_url: 'https://github.com/x/releases/tag/t',
    published_at: '2026-12-01T00:00:00Z', created_at: '2026-12-01T00:00:00Z', assets,
  }
}

let h: typeof import('./handlers')
const get = (path: string, headers: Record<string, string> = {}) => new Request(`https://velora.test${path}`, { headers })

beforeAll(async () => {
  const android = [
    release('android', meta('android', '1.0.0', 1, 'stable')),
    release('android', meta('android', '1.1.0', 3, 'beta')),
    release('android', meta('android', '1.2.0', 4, 'alpha')),
    release('android', meta('android', '1.0.1', 2, 'stable')),
    // Incomplete or invalid: none of these may ever be offered.
    release('android', meta('android', '2.0.0', 20, 'stable'), { draft: true }),
    release('android', meta('android', '2.0.1', 21, 'stable'), { bin: null }),
    release('android', meta('android', '2.0.2', 22, 'stable'), { bin: { size: 5 } }),
    release('android', meta('android', '2.0.3', 23, 'stable'), { bin: { state: 'starter' } }),
    release('android', meta('android', '2.0.4', 24, 'stable'), { bin: { digest: `sha256:${'c'.repeat(64)}` } }),
    release('android', meta('android', '2.0.5', 25, 'stable'), { prerelease: true }),
    release('android', meta('android', '2.0.6', 26, 'stable', { file: { name: 'x.apk', size: 1026, sha256: 'nothex' } })),
    release('android', meta('android', '2.0.7', 27, 'stable'), { tag: 'v9.9.9' }),
    release('android', meta('android', '2.0.8', 28, 'stable', { platform: 'ios' as never })),
    release('android', null, { tag: 'v3.0.0' }),
  ]
  const ios = [release('ios', meta('ios', '1.0.3', 10, 'stable')), release('ios', meta('ios', '1.1.0', 11, 'beta')), release('ios', meta('ios', '1.2.0', 12, 'alpha'))]
  writeFileSync(join(dir, 'android', 'releases.json'), JSON.stringify(android))
  writeFileSync(join(dir, 'ios', 'releases.json'), JSON.stringify(ios))
  mkdirSync(join(dir, 'ota'))
  writeFileSync(join(dir, 'ota', 'config.json'), JSON.stringify({ checkIntervalHours: 6, minimumBuild: { android: 2, ios: 0 }, withdrawn: [], paused: false }))
  writeFileSync(join(dir, 'ota', 'announcements.json'), JSON.stringify([
    { id: 'a1', title: 'Beta testers wanted', body: 'Join', platforms: ['android'], channels: ['beta'] },
    { id: 'a2', title: 'Old news', body: '', ends: '2020-01-01' },
  ]))
  process.env.OTA_FIXTURE_DIR = dir
  h = await import('./handlers')
})

const body = async (r: Response) => r.json() as Promise<any> // eslint-disable-line @typescript-eslint/no-explicit-any

describe('update answers', () => {
  it('offers the newest stable build and never an incomplete release', async () => {
    const a = await body(await h.updatesFor('android')(get('/api/updates/android?channel=stable&build=1')))
    expect(a.latest.version).toBe('1.0.1')
    expect(a.latest.build).toBe(2)
    expect(a.updateAvailable).toBe(true)
    expect(a.required).toBe(true) // build 1 < minimum 2
    expect(a.latest.sha256).toBe(SHA)
    expect(a.latest.downloadUrl).toMatch(/^https:\/\//)
    expect(a.checkIntervalHours).toBe(6)
  })

  it('beta sees beta and stable; alpha sees everything', async () => {
    expect((await body(await h.updatesFor('android')(get('/api/updates/android?channel=beta')))).latest.build).toBe(3)
    expect((await body(await h.updatesFor('android')(get('/api/updates/android?channel=alpha')))).latest.build).toBe(4)
    expect((await body(await h.updatesFor('android')(get('/api/updates/android?channel=nonsense')))).channel).toBe('stable')
  })

  it('never offers an older or equal build (downgrade protection)', async () => {
    const same = await body(await h.updatesFor('android')(get('/api/updates/android?build=2')))
    expect(same.updateAvailable).toBe(false)
    const newer = await body(await h.updatesFor('android')(get('/api/updates/android?build=9')))
    expect(newer.updateAvailable).toBe(false)
    expect(newer.required).toBe(false)
  })

  it('lists only sound releases in history, newest first, with download counts', async () => {
    const r = await body(await h.releases(get('/api/updates/releases?platform=android')))
    expect(r.releases.android.map((x: { build: number }) => x.build)).toEqual([4, 3, 2, 1])
    expect(r.releases.android[0].downloads).toBe(7)
    expect(r.releases.ios).toBeUndefined()
  })

  it('answers a repeat request with 304 and caches publicly', async () => {
    const first = await h.updatesFor('ios')(get('/api/updates/ios'))
    expect(first.headers.get('cache-control')).toContain('s-maxage')
    const again = await h.updatesFor('ios')(get('/api/updates/ios', { 'if-none-match': first.headers.get('etag')! }))
    expect(again.status).toBe(304)
  })

  it('shows only current announcements for the platform and channel', async () => {
    expect((await body(await h.announcements(get('/api/updates/announcements?platform=android&channel=beta')))).announcements.map((a: { id: string }) => a.id)).toEqual(['a1'])
    expect((await body(await h.announcements(get('/api/updates/announcements?platform=ios&channel=stable')))).announcements).toEqual([])
  })
})

describe('validation', async () => {
  const { checkedReleases } = await import('./source')
  const { DEFAULT_CONFIG } = await import('./model')
  it('explains every rejected release', async () => {
    process.env.OTA_FIXTURE_DIR = dir
    const all = await checkedReleases('android', DEFAULT_CONFIG)
    const byVersion = (v: string) => all.find((c) => c.gh.tag_name.startsWith(`v${v}`))!.problems.join(' | ')
    expect(byVersion('2.0.0')).toContain('draft')
    expect(byVersion('2.0.1')).toContain('missing VELORA-Android-2.0.1-21.apk')
    expect(byVersion('2.0.2')).toContain('bytes')
    expect(byVersion('2.0.3')).toContain("hasn't finished uploading")
    expect(byVersion('2.0.4')).toContain("differs from GitHub's digest")
    expect(byVersion('2.0.5')).toContain('marked pre-release')
    expect(byVersion('2.0.6')).toContain('sha256')
    expect(byVersion('3.0.0')).toContain('missing velora-release.json')
    expect(all.find((c) => c.gh.tag_name === 'v9.9.9')!.problems.join()).toContain("doesn't match version")
  })
})

describe('withdrawal and pause', async () => {
  const { updateAnswer, latestFor, DEFAULT_CONFIG } = await import('./model')
  const { offerable } = await import('./source')
  it('a withdrawn release is skipped; pausing offers nothing', async () => {
    const config = { ...DEFAULT_CONFIG, withdrawn: ['android:v1.0.1'] }
    const list = await offerable('android', config)
    expect(latestFor(list, 'stable', config)?.version).toBe('1.0.0')
    expect(updateAnswer('android', list, 'stable', { ...config, paused: true }, 1).updateAvailable).toBe(false)
  })
})

describe('AltStore / SideStore source', () => {
  it('lists stable and beta iOS builds newest first with the required version fields', async () => {
    const s = await body(await h.altSource(get('/source.json')))
    expect(s.name).toBe('VELORA')
    const app = s.apps[0]
    expect(app.bundleIdentifier).toBe('com.velora.music')
    expect(app.versions.map((v: { buildVersion: string }) => v.buildVersion)).toEqual(['11', '10'])
    for (const v of app.versions) {
      expect(v).toMatchObject({ version: expect.any(String), buildVersion: expect.any(String), date: expect.any(String), downloadURL: expect.stringMatching(/^https:/), size: expect.any(Number) })
    }
    expect(app.appPermissions.entitlements).toContain('com.apple.security.application-groups')
    expect(app.version).toBe('1.1.0') // legacy top-level fields for older clients
  })
})

describe('unavailable source', () => {
  it('answers 503 JSON instead of crashing', async () => {
    const { mkdtempSync: mk } = await import('node:fs')
    const empty = mk(join(tmpdir(), 'velora-ota-empty-'))
    const { vi } = await import('vitest')
    vi.resetModules()
    process.env.OTA_FIXTURE_DIR = empty
    const fresh = await import('./handlers')
    const r = await fresh.updatesFor('android')(get('/api/updates/android'))
    expect(r.status).toBe(503)
    expect((await r.json()).error).toMatch(/unavailable/)
    process.env.OTA_FIXTURE_DIR = dir
  })
})

describe('dashboard authentication', async () => {
  const auth = await import('./auth')
  it('is closed until configured, rejects wrong passwords and cross-site writes, and accepts a valid session', async () => {
    delete process.env.ADMIN_PASSWORD_HASH
    expect((await h.adminHealth(get('/api/admin/health'))).status).toBe(503)

    process.env.ADMIN_PASSWORD_HASH = auth.hashPassword('correct horse battery staple')
    process.env.ADMIN_SESSION_SECRET = 'x'.repeat(40)
    const post = (password: string, headers: Record<string, string> = { 'x-velora-admin': '1', 'content-type': 'application/json' }) =>
      h.session(new Request('https://velora.test/api/admin/session', { method: 'POST', headers, body: JSON.stringify({ password }) }))
    expect((await post('wrong')).status).toBe(401)
    expect((await post('correct horse battery staple', { 'content-type': 'application/json' })).status).toBe(403) // no dashboard header
    const ok = await post('correct horse battery staple')
    expect(ok.status).toBe(200)
    const cookie = ok.headers.get('set-cookie')!
    expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Strict/)
    const session = cookie.split(';')[0]

    expect((await h.adminHealth(get('/api/admin/health'))).status).toBe(401)
    const health = await h.adminHealth(get('/api/admin/health', { cookie: session }))
    expect(health.status).toBe(200)
    expect((await health.json()).repos.android.offerable).toBe(4)

    // Visitor counts: needs the session, then the server-side STATS_KEY; the key is sent to the counter, never to the browser.
    expect((await h.adminStats(get('/api/admin/stats'))).status).toBe(401)
    delete process.env.STATS_KEY
    expect((await h.adminStats(get('/api/admin/stats', { cookie: session }))).status).toBe(503)
    process.env.STATS_KEY = 'k'.repeat(24)
    const seen: { url: string; key: string | null }[] = []
    const realFetch = globalThis.fetch
    globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
      seen.push({ url: String(u), key: new Headers(init?.headers).get('x-stats-key') })
      return new Response(JSON.stringify({ app: 'velora', days: 7, totals: { views: 3, downloads: { ios: 1, android: 0, total: 1 } }, series: [] }), { status: 200 })
    }) as typeof fetch
    try {
      const stats = await h.adminStats(get('/api/admin/stats?days=7', { cookie: session }))
      expect(stats.status).toBe(200)
      expect((await stats.json()).totals.views).toBe(3)
      expect(seen[0].url).toMatch(/\/v1\/stats\?app=velora&days=7$/)
      expect(seen[0].key).toBe('k'.repeat(24))
    } finally { globalThis.fetch = realFetch; delete process.env.STATS_KEY }

    // A tampered or expired cookie is refused.
    expect(auth.validSession(get('/', { cookie: session.slice(0, -2) + 'zz' }))).toBe(false)
    expect(auth.validSession(get('/', { cookie: session }), Date.now() + 9 * 3600_000)).toBe(false)
    // Writes need the dashboard's header and this origin.
    const put = await h.adminConfig(new Request('https://velora.test/api/admin/config', { method: 'PUT', headers: { cookie: session, origin: 'https://evil.test', 'x-velora-admin': '1' }, body: '{}' }))
    expect(put.status).toBe(403)
  })

  it('throttles repeated failures', () => {
    for (let i = 0; i < 5; i++) auth.noteFailure('1.2.3.4')
    expect(auth.throttled('1.2.3.4')).toBe(true)
    expect(auth.throttled('5.6.7.8')).toBe(false)
  })
})
