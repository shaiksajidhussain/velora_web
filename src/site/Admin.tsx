// Release dashboard (#/admin). Everything goes through /api/admin/*, which checks the session
// cookie server-side and holds the GitHub token; this page never sees a secret.
import { useCallback, useEffect, useState } from 'react'
import { toast } from '../App'
import { type Channel, type Platform, type Release, API_BASE, formatDate, formatSize } from './updatesApi'
import { RowsSkeleton, Skel } from './Skeleton'

interface AdminRelease {
  githubId: number; tag: string; name: string | null; draft: boolean; prerelease: boolean; url: string; body: string
  created: string; published: string | null; assets: { name: string; size: number; downloads: number; state: string }[]
  problems: string[]; release: Release | null
}
interface Config { checkIntervalHours: number; minimumBuild: Record<Platform, number>; withdrawn: string[]; paused: boolean; channels: Record<string, Channel> }
interface Announcement { id: string; title: string; body: string; platforms: Platform[]; channels: Channel[]; starts?: string; ends?: string; url?: string }

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(`${API_BASE}/api/admin/${path}`, {
    method, credentials: 'same-origin',
    headers: { 'x-velora-admin': '1', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error((d as { error?: string }).error ?? `HTTP ${r.status}`)
  return d as T
}

function SignIn({ onDone, configured }: { onDone: () => void; configured: boolean }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  if (!configured) return <div className="panel" style={{ padding: 22, maxWidth: 560 }}>
    <h2 style={{ marginTop: 0, fontSize: 18 }}>The dashboard isn't set up yet</h2>
    <p className="muted">Set ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET and GITHUB_TOKEN in the hosting provider's environment variables (see docs/RELEASING.md), then reload.</p>
  </div>
  return <form className="panel" style={{ padding: 22, maxWidth: 420, display: 'grid', gap: 12 }} onSubmit={async (e) => {
    e.preventDefault(); setBusy(true)
    try { await call('session', 'POST', { password: pw }); setPw(''); onDone() } catch (err) { toast((err as Error).message) } finally { setBusy(false) }
  }}>
    <h2 style={{ margin: 0, fontSize: 18 }}>Sign in</h2>
    <label className="field">Password<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} style={{ background: 'var(--site-raised)', border: '1px solid var(--site-line)', color: 'var(--site-text)', borderRadius: 10, padding: '8px 10px' }} /></label>
    <button className="btn primary" disabled={busy || !pw}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form>
}

/** The in-app update popup, as people on this channel will see it. */
function Preview({ r }: { r: Release }) {
  return <div style={{ width: 300, borderRadius: 26, background: '#16161b', border: '1px solid #2a2a31', padding: 20, color: '#f3f1ee', display: 'grid', gap: 10 }}>
    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <div style={{ width: 40, height: 40, borderRadius: 12, background: 'radial-gradient(circle at 50% 50%, #000 34%, #b46cff 36%, #2a1840 70%)' }} />
      <div><div style={{ fontWeight: 700 }}>VELORA {r.version}</div><div style={{ fontSize: 12, opacity: 0.6 }}>Build {r.build} · {formatSize(r.size)} · {r.channel}</div></div>
    </div>
    <div style={{ fontSize: 14, fontWeight: 600 }}>A new version is ready</div>
    <ul style={{ margin: 0, paddingLeft: 16, fontSize: 13, opacity: 0.85, lineHeight: 1.5 }}>{r.highlights.slice(0, 4).map((h) => <li key={h}>{h}</li>)}</ul>
    <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
      <div style={{ flex: 1, textAlign: 'center', padding: '9px 0', borderRadius: 99, background: '#ffb547', color: '#1a1206', fontWeight: 700, fontSize: 13 }}>Update</div>
      <div style={{ flex: 1, textAlign: 'center', padding: '9px 0', borderRadius: 99, background: '#26262d', fontSize: 13 }}>Later</div>
    </div>
    <div style={{ fontSize: 11.5, textAlign: 'center', opacity: 0.55 }}>Skip this version</div>
  </div>
}

function ReleaseRow({ platform, r, config, reload }: { platform: Platform; r: AdminRelease; config: Config; reload: () => void }) {
  const [notes, setNotes] = useState(r.body)
  const [busy, setBusy] = useState(false)
  const id = `${platform}:${r.tag}`
  const withdrawn = config.withdrawn.includes(id)
  const act = async (what: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try { await fn(); toast(what); reload() } catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  const setChannel = (c: Channel) => act(`Moved to ${c}`, async () => {
    await call('config', 'PUT', { ...config, channels: { ...config.channels, [id]: c } })
    await call('releases', 'PATCH', { platform, githubId: r.githubId, prerelease: c !== 'stable' })
  })
  const downloads = r.assets.filter((a) => a.name !== 'velora-release.json').reduce((n, a) => n + a.downloads, 0)
  const channel = r.release?.channel ?? config.channels[id] ?? (r.prerelease ? 'beta' : 'stable')
  return <div className="panel" style={{ padding: 16, display: 'grid', gap: 10 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
      <div><strong>{r.tag}</strong> <span className="muted">{r.release ? `· ${r.release.version} (${r.release.build}) · ${formatSize(r.release.size)}` : ''}</span>
        <div className="note">{r.draft ? 'Draft' : withdrawn ? 'Published · withdrawn from updates' : r.release ? 'Live' : 'Published but not offered'} · {downloads.toLocaleString()} downloads · {formatDate(r.published ?? r.created)}</div></div>
      <div className="chips">
        {(['stable', 'beta', 'alpha'] as Channel[]).map((c) => <button key={c} className="chip" disabled={busy} aria-pressed={channel === c} onClick={() => setChannel(c)}>{c}</button>)}
      </div>
    </div>
    {r.problems.length > 0 && <div style={{ color: '#ff8a7a', fontSize: 13 }}>Not offered: {r.problems.join('; ')}</div>}
    <label className="field">Release notes (Markdown; shown in the apps and on the website)
      <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
    <div className="chips">
      <button className="btn small" disabled={busy || notes === r.body} onClick={() => act('Notes saved', () => call('releases', 'PATCH', { platform, githubId: r.githubId, body: notes }))}>Save notes</button>
      {r.draft
        ? <button className="btn small primary" disabled={busy} onClick={() => confirm(`Publish ${r.tag}? People on the ${channel} channel will be offered it.`) && act('Published', () => call('releases', 'PATCH', { platform, githubId: r.githubId, draft: false }))}>Publish</button>
        : <button className="btn small" disabled={busy} onClick={() => confirm(`Unpublish ${r.tag}? It becomes a draft and disappears from the website and the apps.`) && act('Unpublished', () => call('releases', 'PATCH', { platform, githubId: r.githubId, draft: true }))}>Unpublish</button>}
      {!r.draft && <button className="btn small" disabled={busy} onClick={() => act(withdrawn ? 'Offered again' : 'Withdrawn from updates', () => call('config', 'PUT', { ...config, withdrawn: withdrawn ? config.withdrawn.filter((x) => x !== id) : [...config.withdrawn, id] }))}>{withdrawn ? 'Offer again' : 'Withdraw from updates'}</button>}
      <a className="btn small" href={r.url} target="_blank" rel="noreferrer">GitHub</a>
    </div>
  </div>
}

function ConfigEditor({ config, reload }: { config: Config; reload: () => void }) {
  const [c, setC] = useState(config)
  useEffect(() => setC(config), [config])
  const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0))
  return <div className="panel" style={{ padding: 18, display: 'grid', gap: 12 }}>
    <h3 style={{ margin: 0, fontSize: 16 }}>Remote config</h3>
    <label className="field">Check interval while the app is open (hours)<input type="text" inputMode="numeric" value={c.checkIntervalHours} onChange={(e) => setC({ ...c, checkIntervalHours: num(e.target.value) || 1 })} /></label>
    <label className="field">Minimum Android build (below it, the update is required)<input type="text" inputMode="numeric" value={c.minimumBuild.android} onChange={(e) => setC({ ...c, minimumBuild: { ...c.minimumBuild, android: num(e.target.value) } })} /></label>
    <label className="field">Minimum iOS build<input type="text" inputMode="numeric" value={c.minimumBuild.ios} onChange={(e) => setC({ ...c, minimumBuild: { ...c.minimumBuild, ios: num(e.target.value) } })} /></label>
    <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={c.paused} onChange={(e) => setC({ ...c, paused: e.target.checked })} /> Pause all update offers</label>
    <button className="btn small primary" style={{ justifySelf: 'start' }} onClick={async () => { try { await call('config', 'PUT', c); toast('Config saved'); reload() } catch (e) { toast((e as Error).message) } }}>Save config</button>
  </div>
}

function Announcements({ initial }: { initial: Announcement[] }) {
  const [list, setList] = useState(initial)
  useEffect(() => setList(initial), [initial])
  const set = (i: number, a: Partial<Announcement>) => setList(list.map((x, j) => (j === i ? { ...x, ...a } : x)))
  return <div className="panel" style={{ padding: 18, display: 'grid', gap: 12 }}>
    <h3 style={{ margin: 0, fontSize: 16 }}>Announcements</h3>
    {list.map((a, i) => <div key={a.id} style={{ display: 'grid', gap: 8, borderTop: i ? '1px solid var(--site-line)' : undefined, paddingTop: i ? 12 : 0 }}>
      <label className="field">Title<input type="text" value={a.title} onChange={(e) => set(i, { title: e.target.value })} /></label>
      <label className="field">Message<textarea rows={2} value={a.body} onChange={(e) => set(i, { body: e.target.value })} /></label>
      <div className="chips">
        {(['android', 'ios'] as Platform[]).map((p) => <button key={p} className="chip" aria-pressed={a.platforms.includes(p)} onClick={() => set(i, { platforms: a.platforms.includes(p) ? a.platforms.filter((x) => x !== p) : [...a.platforms, p] })}>{p}</button>)}
        {(['stable', 'beta', 'alpha'] as Channel[]).map((c) => <button key={c} className="chip" aria-pressed={a.channels.includes(c)} onClick={() => set(i, { channels: a.channels.includes(c) ? a.channels.filter((x) => x !== c) : [...a.channels, c] })}>{c}</button>)}
        <button className="chip" onClick={() => setList(list.filter((_, j) => j !== i))}>Remove</button>
      </div>
      <label className="field">Ends (optional, YYYY-MM-DD)<input type="text" value={a.ends ?? ''} onChange={(e) => set(i, { ends: e.target.value || undefined })} /></label>
    </div>)}
    <div className="chips">
      <button className="btn small" onClick={() => setList([...list, { id: `n${Date.now().toString(36)}`, title: '', body: '', platforms: ['android', 'ios'], channels: ['stable', 'beta', 'alpha'] }])}>Add announcement</button>
      <button className="btn small primary" onClick={async () => { try { await call('announcements', 'PUT', list); toast('Announcements saved') } catch (e) { toast((e as Error).message) } }}>Save announcements</button>
    </div>
  </div>
}

interface Stats { days: number; totals: { views: number; downloads: { ios: number; android: number; total: number } }; series: { day: string; views: number; downloads: { ios: number; android: number; total: number } }[] }

/** Page views and download clicks per day, counted by the INKU API (counts only, no visitor data). */
function Visitors() {
  const [days, setDays] = useState(30)
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setStats(null); setError('')
    call<Stats>(`stats?days=${days}`).then((d) => { if (live) setStats(d) }).catch((e) => { if (live) setError((e as Error).message) })
    return () => { live = false }
  }, [days])
  const peak = Math.max(1, ...(stats?.series.map((d) => d.views) ?? [1]))
  return <div className="panel" style={{ padding: 18, display: 'grid', gap: 12 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>Visitors and downloads</h3>
      <div className="chips">{[7, 30, 90].map((n) => <button key={n} className="chip" aria-pressed={days === n} onClick={() => setDays(n)}>{n} days</button>)}</div>
    </div>
    {error ? <p className="muted">{error}</p> : !stats ? <Skel w="70%" h={11} /> : <>
      <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
        <div><div style={{ fontSize: 26, fontWeight: 700 }}>{stats.totals.views.toLocaleString()}</div><div className="note">page views</div></div>
        <div><div style={{ fontSize: 26, fontWeight: 700 }}>{stats.totals.downloads.total.toLocaleString()}</div><div className="note">download clicks</div></div>
        <div><div style={{ fontSize: 26, fontWeight: 700 }}>{stats.totals.downloads.ios.toLocaleString()} / {stats.totals.downloads.android.toLocaleString()}</div><div className="note">iOS / Android</div></div>
      </div>
      <div style={{ display: 'grid', gap: 3, maxHeight: 320, overflow: 'auto' }}>
        {[...stats.series].reverse().map((d) => <div key={d.day} style={{ display: 'grid', gridTemplateColumns: '84px 1fr 120px', gap: 8, alignItems: 'center', fontSize: 12.5 }}>
          <span className="muted">{d.day.slice(5)}</span>
          <span style={{ height: 8, borderRadius: 4, background: 'var(--site-line)' }}><span style={{ display: 'block', height: 8, borderRadius: 4, width: `${(d.views / peak) * 100}%`, background: 'var(--site-accent, #ffb547)' }} /></span>
          <span style={{ textAlign: 'right' }}>{d.views} views · {d.downloads.total} dl</span>
        </div>)}
      </div>
    </>}
  </div>
}

export default function Admin() {
  const [session, setSession] = useState<{ signedIn: boolean; configured: boolean } | null>(null)
  const [data, setData] = useState<{ releases: Record<Platform, AdminRelease[]>; config: Config } | null>(null)
  const [health, setHealth] = useState<Record<string, unknown> | null>(null)
  const [ann, setAnn] = useState<Announcement[]>([])
  const [platform, setPlatform] = useState<Platform>('android')

  const reload = useCallback(async () => {
    try {
      setData(await call('releases'))
      setHealth(await call('health'))
      const a = await fetch(`${API_BASE}/api/updates/announcements?channel=alpha`).then((r) => r.json()).catch(() => ({ announcements: [] }))
      setAnn(a.announcements ?? [])
    } catch (e) { toast((e as Error).message) }
  }, [])
  useEffect(() => { void call<{ signedIn: boolean; configured: boolean }>('session').then(setSession).catch(() => setSession({ signedIn: false, configured: false })) }, [])
  useEffect(() => { if (session?.signedIn) void reload() }, [session, reload])

  const live = data?.releases[platform].find((r) => r.release && !r.draft)?.release
  return <div className="wrap" style={{ paddingTop: 34, paddingBottom: 60 }}>
    <div className="eyebrow">Admin</div>
    <h1 className="h2" style={{ marginBottom: 14 }}>Release dashboard</h1>
    {!session ? <RowsSkeleton rows={2} />
      : !session.signedIn ? <SignIn configured={session.configured} onDone={() => setSession({ ...session, signedIn: true })} />
      : <div style={{ display: 'grid', gap: 22 }}>
          <div className="chips">
            {(['android', 'ios'] as Platform[]).map((p) => <button key={p} className="chip" aria-pressed={platform === p} onClick={() => setPlatform(p)}>{p === 'android' ? 'Android' : 'iOS'}</button>)}
            <button className="btn small" onClick={() => void reload()}>Refresh</button>
            <button className="btn small" onClick={async () => { await call('session', 'DELETE'); setSession({ ...session, signedIn: false }) }}>Sign out</button>
          </div>
          <div className="split one" style={{ gap: 18 }}>
            <section style={{ display: 'grid', gap: 12 }}>
              <h2 style={{ fontSize: 18, margin: 0 }}>Releases</h2>
              <p className="note">New builds are uploaded by <code>./release.sh {platform}</code> (or the GitHub Actions workflow), which builds, verifies and leaves a draft here. Browser uploads aren't offered: the hosting's request limit (4.5 MB) is far below an app's size.</p>
              {data ? data.releases[platform].length ? data.releases[platform].map((r) => <ReleaseRow key={r.githubId} platform={platform} r={r} config={data.config} reload={() => void reload()} />)
                : <p className="muted">No releases yet.</p> : <RowsSkeleton />}
            </section>
            <section style={{ display: 'grid', gap: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'start' }}>
              <div style={{ display: 'grid', gap: 10 }}><h3 style={{ margin: 0, fontSize: 16 }}>Update popup preview</h3>{live ? <Preview r={live} /> : <p className="muted">No live release on {platform}.</p>}</div>
              {data && <ConfigEditor config={data.config} reload={() => void reload()} />}
              <Visitors />
              <Announcements initial={ann} />
              <div className="panel" style={{ padding: 18 }}>
                <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Service health</h3>
                <pre style={{ margin: 0, fontSize: 12, whiteSpace: 'pre-wrap', color: 'var(--site-muted)' }}>{health ? JSON.stringify(health, null, 2) : <span style={{ display: 'grid', gap: 8 }}><Skel w="60%" h={11} /><Skel w="80%" h={11} /><Skel w="45%" h={11} /></span>}</pre>
              </div>
            </section>
          </div>
        </div>}
  </div>
}
