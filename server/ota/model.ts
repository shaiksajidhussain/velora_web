// The OTA release model: what a VELORA release on GitHub must carry, how it is checked, and how
// a channel picks its latest build. Pure functions, no I/O, so both the API and the tests use them.
//
// A release is offered only when all of these hold (anything else is "incomplete" and invisible):
//   - it is published (not a draft) on the platform's own repository;
//   - it carries `velora-release.json` (this file's ReleaseMeta) and the binary it names;
//   - both assets finished uploading, the binary's size matches, and its SHA-256 is well formed
//     (and equals GitHub's own digest of the asset where GitHub reports one);
//   - its channel agrees with GitHub's pre-release flag (stable = not a pre-release);
//   - the remote config hasn't withdrawn it.

export type Platform = 'android' | 'ios'
export type Channel = 'stable' | 'beta' | 'alpha'
export const PLATFORMS: Platform[] = ['android', 'ios']
export const CHANNELS: Channel[] = ['stable', 'beta', 'alpha']
export const META_ASSET = 'velora-release.json'

/** What `release.sh` writes into `velora-release.json` beside the binary. */
export interface ReleaseMeta {
  schema: 1
  platform: Platform
  version: string
  build: number
  channel: Channel
  /** ISO 8601. */
  date: string
  /** Minimum OS: Android version name ("8.0") or iOS version ("26.0"). */
  minOS: string
  file: { name: string; size: number; sha256: string }
  highlights: string[]
  /** Markdown. */
  notes: string
  android?: { packageName: string; signerSha256: string; minSdk?: number }
  ios?: { bundleIdentifier: string; entitlements: string[]; privacy: Record<string, string> }
}

/** The parts of GitHub's release object this service reads. */
export interface GitHubAsset {
  id: number
  name: string
  size: number
  state: string
  download_count: number
  browser_download_url: string
  url: string
  updated_at: string
  digest?: string | null
}
export interface GitHubRelease {
  id: number
  tag_name: string
  name: string | null
  body: string | null
  draft: boolean
  prerelease: boolean
  html_url: string
  published_at: string | null
  created_at: string
  assets: GitHubAsset[]
}

/** A release as the apps and the website see it. */
export interface Release {
  id: string
  githubId: number
  platform: Platform
  version: string
  build: number
  channel: Channel
  date: string
  minOS: string
  fileName: string
  size: number
  sha256: string
  downloadUrl: string
  releaseUrl: string
  highlights: string[]
  notes: string
  downloads: number
  withdrawn: boolean
  android?: ReleaseMeta['android']
  ios?: ReleaseMeta['ios']
}

export interface OtaConfig {
  /** How often an app checks while it is open, in hours. */
  checkIntervalHours: number
  /** Builds below these are told the update is required (the popup has no Later). */
  minimumBuild: Record<Platform, number>
  /** Release ids ("android:v1.0.1") no longer offered as updates; history still lists them. */
  withdrawn: string[]
  /** Turns update offers off everywhere, say while a bad build is being pulled. */
  paused: boolean
  /** Channel changes made in the dashboard ("android:v1.1.0-beta.3" → "stable"), over the metadata's. */
  channels: Record<string, Channel>
}

export interface Announcement {
  id: string
  title: string
  body: string
  platforms: Platform[]
  channels: Channel[]
  /** ISO dates; outside the window it isn't shown. */
  starts?: string
  ends?: string
  url?: string
}

export const DEFAULT_CONFIG: OtaConfig = {
  checkIntervalHours: 12,
  minimumBuild: { android: 0, ios: 0 },
  withdrawn: [],
  paused: false,
  channels: {},
}

const SEMVER = /^\d+\.\d+(\.\d+)?$/
const SHA256 = /^[0-9a-f]{64}$/

/** Problems with a metadata object, empty when it is sound. */
export function metaProblems(m: unknown, platform: Platform): string[] {
  const p: string[] = []
  if (!m || typeof m !== 'object') return ['velora-release.json is not an object']
  const r = m as Partial<ReleaseMeta>
  if (r.schema !== 1) p.push('schema must be 1')
  if (r.platform !== platform) p.push(`platform must be ${platform}`)
  if (typeof r.version !== 'string' || !SEMVER.test(r.version)) p.push('version must look like 1.2.3')
  if (!Number.isInteger(r.build) || (r.build as number) < 1) p.push('build must be a positive whole number')
  if (!CHANNELS.includes(r.channel as Channel)) p.push('channel must be stable, beta or alpha')
  if (typeof r.date !== 'string' || Number.isNaN(Date.parse(r.date))) p.push('date must be ISO 8601')
  if (typeof r.minOS !== 'string' || !r.minOS) p.push('minOS is missing')
  const f = r.file
  if (!f || typeof f.name !== 'string' || !Number.isInteger(f.size) || f.size <= 0) p.push('file name and size are required')
  else if (typeof f.sha256 !== 'string' || !SHA256.test(f.sha256)) p.push('file.sha256 must be 64 lower-case hex digits')
  else if (!f.name.endsWith(platform === 'android' ? '.apk' : '.ipa')) p.push(`file must be ${platform === 'android' ? 'an .apk' : 'an .ipa'}`)
  if (!Array.isArray(r.highlights)) p.push('highlights must be a list')
  if (typeof r.notes !== 'string') p.push('notes must be text')
  if (platform === 'android' && (!r.android?.packageName || !SHA256.test(r.android?.signerSha256 ?? ''))) p.push('android.packageName and android.signerSha256 are required')
  if (platform === 'ios' && (!r.ios?.bundleIdentifier || !Array.isArray(r.ios?.entitlements))) p.push('ios.bundleIdentifier and ios.entitlements are required')
  return p
}

/** Checks a GitHub release against its metadata; problems are empty when it can be offered. */
export function releaseProblems(gh: GitHubRelease, meta: ReleaseMeta | null, platform: Platform, metaError?: string): string[] {
  const p: string[] = []
  if (gh.draft) p.push('draft')
  const metaAsset = gh.assets.find((a) => a.name === META_ASSET)
  if (!metaAsset) return [...p, `missing ${META_ASSET}`]
  if (metaAsset.state !== 'uploaded') p.push(`${META_ASSET} hasn't finished uploading`)
  if (metaError) return [...p, metaError]
  if (!meta) return [...p, `${META_ASSET} unreadable`]
  const mp = metaProblems(meta, platform)
  if (mp.length) return [...p, ...mp]
  const bin = gh.assets.find((a) => a.name === meta.file.name)
  if (!bin) p.push(`missing ${meta.file.name}`)
  else {
    if (bin.state !== 'uploaded') p.push(`${bin.name} hasn't finished uploading`)
    if (bin.size !== meta.file.size) p.push(`${bin.name} is ${bin.size} bytes, metadata says ${meta.file.size}`)
    const digest = bin.digest?.startsWith('sha256:') ? bin.digest.slice(7) : null
    if (digest && digest !== meta.file.sha256) p.push(`${bin.name} SHA-256 differs from GitHub's digest`)
  }
  if (!gh.tag_name.startsWith(`v${meta.version}`)) p.push(`tag ${gh.tag_name} doesn't match version ${meta.version}`)
  if ((meta.channel === 'stable') === gh.prerelease) p.push(meta.channel === 'stable' ? 'stable release is marked pre-release' : `${meta.channel} release isn't marked pre-release`)
  return p
}

/** The metadata with the dashboard's channel choice applied. */
export function effectiveMeta(gh: GitHubRelease, meta: ReleaseMeta, config: OtaConfig): ReleaseMeta {
  const override = config.channels[`${meta.platform}:${gh.tag_name}`]
  return override ? { ...meta, channel: override } : meta
}

export function toRelease(gh: GitHubRelease, meta: ReleaseMeta, config: OtaConfig): Release {
  const bin = gh.assets.find((a) => a.name === meta.file.name)!
  const id = `${meta.platform}:${gh.tag_name}`
  return {
    id, githubId: gh.id, platform: meta.platform, version: meta.version, build: meta.build, channel: meta.channel,
    date: meta.date, minOS: meta.minOS, fileName: bin.name, size: bin.size, sha256: meta.file.sha256,
    downloadUrl: bin.browser_download_url, releaseUrl: gh.html_url, highlights: meta.highlights.slice(0, 8).map(String),
    // Notes edited on GitHub (or in the dashboard) win over the copy written at build time.
    notes: gh.body?.trim() || meta.notes, downloads: bin.download_count, withdrawn: config.withdrawn.includes(id),
    android: meta.android, ios: meta.ios,
  }
}

/** The channels a person on `channel` is offered: their own and every steadier one. */
export function channelsFor(channel: Channel): Channel[] {
  return CHANNELS.slice(0, CHANNELS.indexOf(channel) + 1)
}

export function parseChannel(v: string | null | undefined): Channel {
  return CHANNELS.includes(v as Channel) ? (v as Channel) : 'stable'
}

/** Newest build first; ties (which release.sh refuses) by date. */
export function sortReleases(list: Release[]): Release[] {
  return [...list].sort((a, b) => b.build - a.build || Date.parse(b.date) - Date.parse(a.date))
}

/** The newest offerable release for a channel, or null. */
export function latestFor(list: Release[], channel: Channel, config: OtaConfig): Release | null {
  if (config.paused) return null
  const allowed = channelsFor(channel)
  return sortReleases(list).find((r) => allowed.includes(r.channel) && !r.withdrawn) ?? null
}

export interface UpdateAnswer {
  platform: Platform
  channel: Channel
  latest: Release | null
  /** Set when the caller sent its build: whether `latest` is newer. Never true for an older build. */
  updateAvailable?: boolean
  /** The caller's build is below the configured minimum. */
  required?: boolean
  minimumBuild: number
  checkIntervalHours: number
  paused: boolean
  generatedAt: string
}

export function updateAnswer(platform: Platform, list: Release[], channel: Channel, config: OtaConfig, currentBuild: number | null, now = new Date()): UpdateAnswer {
  const latest = latestFor(list, channel, config)
  const answer: UpdateAnswer = {
    platform, channel, latest, minimumBuild: config.minimumBuild[platform] ?? 0,
    checkIntervalHours: config.checkIntervalHours, paused: config.paused, generatedAt: now.toISOString(),
  }
  if (currentBuild != null) {
    // Downgrade protection: only a strictly higher build is an update.
    answer.updateAvailable = !!latest && latest.build > currentBuild
    answer.required = answer.updateAvailable && currentBuild < answer.minimumBuild
  }
  return answer
}

export function sanitiseConfig(raw: unknown): OtaConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<OtaConfig>
  const hours = Number(r.checkIntervalHours)
  const mb = (r.minimumBuild ?? {}) as Partial<Record<Platform, number>>
  return {
    checkIntervalHours: Number.isFinite(hours) ? Math.min(168, Math.max(1, hours)) : DEFAULT_CONFIG.checkIntervalHours,
    minimumBuild: { android: Math.max(0, Math.floor(Number(mb.android) || 0)), ios: Math.max(0, Math.floor(Number(mb.ios) || 0)) },
    withdrawn: Array.isArray(r.withdrawn) ? r.withdrawn.filter((x): x is string => typeof x === 'string').slice(0, 200) : [],
    paused: r.paused === true,
    channels: Object.fromEntries(Object.entries(r.channels && typeof r.channels === 'object' ? r.channels : {})
      .filter((e): e is [string, Channel] => CHANNELS.includes(e[1] as Channel)).slice(0, 200)),
  }
}

export function sanitiseAnnouncements(raw: unknown): Announcement[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((a): Announcement[] => {
    if (!a || typeof a !== 'object' || typeof a.id !== 'string' || typeof a.title !== 'string') return []
    const platforms = (Array.isArray(a.platforms) ? a.platforms : PLATFORMS).filter((p: unknown): p is Platform => PLATFORMS.includes(p as Platform))
    const channels = (Array.isArray(a.channels) ? a.channels : CHANNELS).filter((c: unknown): c is Channel => CHANNELS.includes(c as Channel))
    return [{
      id: a.id.slice(0, 64), title: String(a.title).slice(0, 120), body: String(a.body ?? '').slice(0, 2000), platforms, channels,
      starts: typeof a.starts === 'string' ? a.starts : undefined, ends: typeof a.ends === 'string' ? a.ends : undefined,
      url: typeof a.url === 'string' && a.url.startsWith('https://') ? a.url : undefined,
    }]
  }).slice(0, 50)
}

export function activeAnnouncements(list: Announcement[], platform: Platform | null, channel: Channel, now = new Date()): Announcement[] {
  const t = now.getTime()
  const allowed = channelsFor(channel)
  return list.filter((a) => (!platform || a.platforms.includes(platform)) && a.channels.some((c) => allowed.includes(c)) &&
    (!a.starts || Date.parse(a.starts) <= t) && (!a.ends || Date.parse(a.ends) > t))
}
