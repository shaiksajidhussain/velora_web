// The update service's HTTP handlers, as plain (Request) => Response functions: Vercel runs them
// from /api, the Vite dev server mounts them for local testing, and the tests call them directly.
import { createHash } from 'node:crypto'
import {
  type Announcement, type OtaConfig, type Platform, type Release, PLATFORMS, CHANNELS,
  activeAnnouncements, effectiveMeta, parseChannel, releaseProblems, sanitiseAnnouncements, sanitiseConfig, sortReleases, updateAnswer,
} from './model.js'
import {
  ANNOUNCEMENTS_PATH, CONFIG_PATH, OWNER, REPOS, WEB_REPO, checkedReleases, forget, github, hasToken, loadAnnouncements,
  loadConfig, offerable, readMeta, stats, usingFixtures, writeRepoJson,
} from './source.js'
import { authConfigured, clearCookie, clientIp, noteFailure, sameOrigin, sessionCookie, throttled, validSession, verifyPassword } from './auth.js'

/** Public answers: the CDN keeps them 5 minutes and may serve a stale copy for an hour while it refreshes. */
const PUBLIC_CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'

function json(body: unknown, req: Request, init: { status?: number; cache?: string; headers?: Record<string, string> } = {}): Response {
  const text = JSON.stringify(body)
  // The time an answer was made doesn't make it a different answer.
  const etag = `"${createHash('sha256').update(text.replace(/"generatedAt":"[^"]*"/, '')).digest('base64url').slice(0, 27)}"`
  const headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8', 'cache-control': init.cache ?? PUBLIC_CACHE, etag,
    'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', ...init.headers,
  }
  if ((init.status ?? 200) === 200 && req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers })
  return new Response(text, { status: init.status ?? 200, headers })
}

const failure = (req: Request, status: number, error: string) => json({ error }, req, { status, cache: 'no-store' })

async function guard(req: Request, fn: () => Promise<Response>): Promise<Response> {
  try { return await fn() } catch (e) {
    // The apps treat any non-200 as "couldn't check" and keep what they had.
    return json({ error: 'The update service is unavailable. Try again later.', detail: e instanceof Error ? e.message : undefined }, req,
      { status: 503, cache: 'public, max-age=30, s-maxage=30' })
  }
}

// MARK: Public

/** GET /api/updates/{android|ios}?channel=beta&build=12 */
export function updatesFor(platform: Platform) {
  return (req: Request) => guard(req, async () => {
    const q = new URL(req.url).searchParams
    const build = q.has('build') ? Number(q.get('build')) : null
    const config = await loadConfig()
    const list = await offerable(platform, config)
    const answer = updateAnswer(platform, list, parseChannel(q.get('channel')), config, Number.isFinite(build) ? build : null)
    return json(answer, req)
  })
}

/** GET /api/updates/releases?platform=android&channel=alpha — history, newest first. */
export const releases = (req: Request) => guard(req, async () => {
  const q = new URL(req.url).searchParams
  const platform = q.get('platform') as Platform | null
  const channel = parseChannel(q.get('channel') ?? 'alpha')
  const config = await loadConfig()
  const out: Record<string, Release[]> = {}
  for (const p of PLATFORMS) {
    if (platform && platform !== p) continue
    const allowed = CHANNELS.slice(0, CHANNELS.indexOf(channel) + 1)
    out[p] = sortReleases(await offerable(p, config)).filter((r) => allowed.includes(r.channel))
  }
  return json({ releases: out, generatedAt: new Date().toISOString() }, req)
})

/** GET /api/updates/config */
export const config = (req: Request) => guard(req, async () => json(await loadConfig(), req))

/** GET /api/updates/announcements?platform=ios&channel=beta */
export const announcements = (req: Request) => guard(req, async () => {
  const q = new URL(req.url).searchParams
  const platform = PLATFORMS.includes(q.get('platform') as Platform) ? (q.get('platform') as Platform) : null
  return json({ announcements: activeAnnouncements(await loadAnnouncements(), platform, parseChannel(q.get('channel'))) }, req)
})

const SITE = process.env.OTA_SITE_URL || 'https://velora.vercel.app'

/**
 * GET /source.json — an AltStore / SideStore source (format per faq.altstore.io/developers/make-a-source).
 * Stable and beta builds are listed (newest first); alpha stays in the app's own channel picker.
 * The legacy top-level version fields are kept for older AltStore and SideStore builds.
 */
export const altSource = (req: Request) => guard(req, async () => {
  const conf = await loadConfig()
  const list = sortReleases(await offerable('ios', conf)).filter((r) => r.channel !== 'alpha' && !r.withdrawn)
  const latest = list[0]
  const icon = `${SITE}/icon-1024.png`
  const app = {
    name: 'VELORA', bundleIdentifier: latest?.ios?.bundleIdentifier ?? 'com.velora.music', developerName: 'VELORA',
    subtitle: 'Feel every sound.', localizedDescription: 'A music player with themes, layouts and lyrics you shape yourself. Based on BitChord (GPL-3.0).',
    iconURL: icon, tintColor: '#FFB547', category: 'entertainment', screenshots: [] as string[],
    versions: list.map((r) => ({
      version: r.version, buildVersion: String(r.build), date: r.date, localizedDescription: [r.highlights.map((h) => `• ${h}`).join('\n'), r.notes].filter(Boolean).join('\n\n'),
      downloadURL: r.downloadUrl, size: r.size, minOSVersion: r.minOS,
    })),
    appPermissions: { entitlements: latest?.ios?.entitlements ?? [], privacy: latest?.ios?.privacy ?? {} },
    ...(latest ? { version: latest.version, versionDate: latest.date, versionDescription: latest.notes, downloadURL: latest.downloadUrl, size: latest.size } : {}),
  }
  const news = (await loadAnnouncements()).filter((a) => a.platforms.includes('ios')).slice(0, 10)
    .map((a) => ({ title: a.title, identifier: a.id, caption: a.body.slice(0, 200), date: a.starts ?? new Date().toISOString().slice(0, 10), tintColor: '#FFB547', notify: false, ...(a.url ? { url: a.url } : {}), appID: app.bundleIdentifier }))
  return json({
    name: 'VELORA', identifier: 'app.velora.source', subtitle: 'Official VELORA builds', description: 'Stable and beta builds of VELORA for iPhone, from GitHub Releases.',
    iconURL: icon, website: SITE, tintColor: '#FFB547', featuredApps: [app.bundleIdentifier], apps: [app], news,
  }, req)
})

// MARK: Admin

async function admin(req: Request, fn: () => Promise<Response>, write = false): Promise<Response> {
  if (!authConfigured()) return failure(req, 503, 'The dashboard is not set up: ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET are missing.')
  if (!validSession(req)) return failure(req, 401, 'Sign in again.')
  if (write && !sameOrigin(req)) return failure(req, 403, 'Rejected: not from the dashboard.')
  try { return await fn() } catch (e) { return failure(req, 502, e instanceof Error ? e.message : 'Failed') }
}

/** POST /api/admin/session {password}; DELETE signs out; GET says whether signed in. */
export async function session(req: Request): Promise<Response> {
  if (req.method === 'GET') return json({ signedIn: validSession(req), configured: authConfigured() }, req, { cache: 'no-store' })
  if (req.method === 'DELETE') return json({ signedIn: false }, req, { cache: 'no-store', headers: { 'set-cookie': clearCookie() } })
  if (req.method !== 'POST') return failure(req, 405, 'Method not allowed')
  if (!authConfigured()) return failure(req, 503, 'The dashboard is not set up.')
  if (!sameOrigin(req)) return failure(req, 403, 'Rejected.')
  const ip = clientIp(req)
  if (throttled(ip)) return failure(req, 429, 'Too many attempts. Wait ten minutes.')
  const body = (await req.json().catch(() => ({}))) as { password?: string }
  if (!body.password || !verifyPassword(body.password, process.env.ADMIN_PASSWORD_HASH)) {
    noteFailure(ip)
    return failure(req, 401, 'Wrong password.')
  }
  return json({ signedIn: true }, req, { cache: 'no-store', headers: { 'set-cookie': sessionCookie() } })
}

/** GET /api/admin/releases — every release of both apps, drafts and rejected ones with their problems. */
export const adminReleases = (req: Request) => {
  if (req.method === 'PATCH') return adminEditRelease(req)
  return admin(req, async () => {
    const conf = await loadConfig()
    const out: Record<string, unknown[]> = {}
    for (const p of PLATFORMS) {
      out[p] = (await checkedReleases(p, conf)).map((c) => ({
        githubId: c.gh.id, tag: c.gh.tag_name, name: c.gh.name, draft: c.gh.draft, prerelease: c.gh.prerelease, url: c.gh.html_url,
        body: c.gh.body ?? '', created: c.gh.created_at, published: c.gh.published_at,
        assets: c.gh.assets.map((a) => ({ name: a.name, size: a.size, downloads: a.download_count, state: a.state })),
        problems: c.problems.filter((x) => x !== 'draft'), release: c.release,
      }))
    }
    return json({ releases: out, config: conf }, req, { cache: 'no-store' })
  })
}

/** PATCH /api/admin/releases {platform, githubId, body?, draft?, prerelease?} — edits on GitHub itself. */
const adminEditRelease = (req: Request) => admin(req, async () => {
  const b = (await req.json()) as { platform: Platform; githubId: number; body?: string; draft?: boolean; prerelease?: boolean }
  if (!PLATFORMS.includes(b.platform) || !Number.isInteger(b.githubId)) return failure(req, 400, 'platform and githubId are required')
  // Publishing goes through the same checks the apps rely on: an incomplete release stays a draft.
  if (b.draft === false) {
    const conf = await loadConfig()
    forget()
    const target = (await checkedReleases(b.platform, conf)).find((c) => c.gh.id === b.githubId)
    if (!target) return failure(req, 404, 'No such release')
    const left = await publishProblems(b.platform, target.gh.id, b.prerelease ?? target.gh.prerelease)
    if (left.length) return failure(req, 409, `Not published: ${left.join('; ')}`)
  }
  const patch: Record<string, unknown> = {}
  if (typeof b.body === 'string') patch.body = b.body.slice(0, 100_000)
  if (typeof b.draft === 'boolean') patch.draft = b.draft
  if (typeof b.prerelease === 'boolean') patch.prerelease = b.prerelease
  const res = await github('PATCH', `/repos/${OWNER}/${REPOS[b.platform]}/releases/${b.githubId}`, patch)
  if (!res.ok) return failure(req, 502, `GitHub ${res.status}`)
  forget()
  return json({ ok: true }, req, { cache: 'no-store' })
}, true)

/** What would keep a draft from being offered once published (the draft flag itself aside). */
async function publishProblems(platform: Platform, githubId: number, prerelease: boolean): Promise<string[]> {
  const conf = await loadConfig()
  const c = (await checkedReleases(platform, conf)).find((x) => x.gh.id === githubId)
  if (!c) return ['no such release']
  const asPublished = { ...c.gh, draft: false, prerelease }
  const meta = await readMeta(platform, asPublished)
  return 'error' in meta ? releaseProblems(asPublished, null, platform, meta.error) : releaseProblems(asPublished, effectiveMeta(asPublished, meta, conf), platform)
}

/** PUT /api/admin/config — the remote config (minimum builds, withdrawn releases, pause, interval). */
export const adminConfig = (req: Request) => admin(req, async () => {
  const next: OtaConfig = sanitiseConfig(await req.json())
  await writeRepoJson(CONFIG_PATH, next, 'OTA: update remote config (dashboard)')
  forget()
  return json(next, req, { cache: 'no-store' })
}, true)

/** PUT /api/admin/announcements — the whole list. */
export const adminAnnouncements = (req: Request) => admin(req, async () => {
  const next: Announcement[] = sanitiseAnnouncements(await req.json())
  await writeRepoJson(ANNOUNCEMENTS_PATH, next, 'OTA: update announcements (dashboard)')
  forget()
  return json({ announcements: next }, req, { cache: 'no-store' })
}, true)

/**
 * GET /api/admin/stats?days=30 — page views and download clicks per day, counted by the INKU API
 * (the same service that serves the download links). The shared STATS_KEY stays on the server.
 */
export const adminStats = (req: Request) => admin(req, async () => {
  const key = process.env.STATS_KEY
  if (!key) return failure(req, 503, 'Visitor counts are not set up: STATS_KEY is missing.')
  const days = Math.min(90, Math.max(1, Math.floor(Number(new URL(req.url).searchParams.get('days'))) || 30))
  const base = process.env.STATS_API_URL ?? 'https://inkube.vercel.app'
  const r = await fetch(`${base}/v1/stats?app=velora&days=${days}`, { headers: { 'x-stats-key': key, accept: 'application/json' } })
  if (!r.ok) return failure(req, 502, `The counter answered ${r.status}.`)
  return json(await r.json(), req, { cache: 'no-store' })
})

/** GET /api/admin/health — whether the service can see GitHub, and how each repository looks. */
export const adminHealth = (req: Request) => admin(req, async () => {
  const conf = await loadConfig()
  const repos: Record<string, unknown> = {}
  for (const p of PLATFORMS) {
    try {
      const all = await checkedReleases(p, conf)
      repos[p] = { repo: `${OWNER}/${REPOS[p]}`, total: all.length, offerable: all.filter((c) => c.release).length, drafts: all.filter((c) => c.gh.draft).length, rejected: all.filter((c) => !c.release && !c.gh.draft).length }
    } catch (e) { repos[p] = { repo: `${OWNER}/${REPOS[p]}`, error: e instanceof Error ? e.message : 'failed' } }
  }
  return json({
    ok: true, fixtures: usingFixtures(), token: hasToken(), webRepo: `${OWNER}/${WEB_REPO}`, repos, config: conf, stats,
    checkedAt: new Date().toISOString(),
  }, req, { cache: 'no-store' })
})
