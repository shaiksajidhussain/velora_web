// Download Centre: every VELORA build from GitHub Releases, through this site's update service.
// Until the first GitHub release exists (or if the service can't be reached), it falls back to the
// current download links, so the page is never empty.
import { useState } from 'react'
import { toast } from '../App'
import { useBuilds } from './downloads'
import { trackDownload } from './track'
import { ReleaseCardSkeleton } from './Skeleton'
import { type Channel, type Platform, type Release, SOURCE_URL, formatDate, formatSize, latest, useReleases } from './updatesApi'

const NAMES: Record<Platform, string> = { android: 'Android', ios: 'iPhone' }
const CHANNEL_TEXT: Record<Channel, string> = {
  stable: 'Finished releases. Recommended.',
  beta: 'Next release, nearly done. May have rough edges.',
  alpha: 'Newest work in progress. For testers; expect bugs.',
}

function copy(text: string, what: string) {
  void navigator.clipboard.writeText(text).then(() => toast(`${what} copied`), () => prompt(`Copy the ${what.toLowerCase()}`, text))
}

function ReleaseCard({ r }: { r: Release }) {
  return <div className="panel" style={{ padding: 20, display: 'grid', gap: 10 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
      <div><div className="eyebrow">{NAMES[r.platform]} · {r.channel}</div>
        <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>VELORA {r.version} <span className="muted" style={{ fontSize: 15, fontWeight: 500 }}>build {r.build}</span></div></div>
      <a className="btn primary" href={r.downloadUrl} download onClick={() => trackDownload(r.platform)}>Download {r.platform === 'android' ? 'APK' : 'IPA'} · {formatSize(r.size)}</a>
    </div>
    <div className="muted" style={{ fontSize: 13.5 }}>
      Released {formatDate(r.date)} · Needs {r.platform === 'android' ? 'Android' : 'iOS'} {r.minOS} or later · {r.downloads.toLocaleString()} downloads
    </div>
    {r.highlights.length > 0 && <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>{r.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
    <details><summary style={{ cursor: 'pointer', fontSize: 14 }}>Release notes</summary>
      <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, color: 'var(--site-muted)', margin: '10px 0 0' }}>{r.notes}</pre></details>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5 }}>
      <span className="muted">SHA-256</span>
      <code style={{ fontSize: 11.5, wordBreak: 'break-all', color: 'var(--site-faint)' }}>{r.sha256}</code>
      <button className="btn small" onClick={() => copy(r.sha256, 'Checksum')}>Copy</button>
      <a className="btn small" href={r.releaseUrl} target="_blank" rel="noreferrer">On GitHub</a>
    </div>
  </div>
}

function History({ list }: { list: Release[] }) {
  if (list.length < 2) return null
  return <details style={{ marginTop: 12 }}><summary style={{ cursor: 'pointer' }}>Previous versions ({list.length - 1})</summary>
    <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10, fontSize: 13.5 }}>
      <thead><tr className="muted" style={{ textAlign: 'left' }}><th>Version</th><th>Channel</th><th>Date</th><th>Size</th><th>Downloads</th><th /></tr></thead>
      <tbody>{list.slice(1).map((r) => <tr key={r.id} style={{ borderTop: '1px solid var(--site-line)' }}>
        <td style={{ padding: '8px 0' }}>{r.version} ({r.build}){r.withdrawn ? ' · withdrawn' : ''}</td><td>{r.channel}</td><td>{formatDate(r.date)}</td>
        <td>{formatSize(r.size)}</td><td>{r.downloads.toLocaleString()}</td>
        <td style={{ textAlign: 'right' }}><a href={r.downloadUrl} download onClick={() => trackDownload(r.platform)}>Download</a> · <button className="chip" onClick={() => copy(r.sha256, 'Checksum')}>SHA-256</button></td>
      </tr>)}</tbody>
    </table></details>
}

function Guide({ platform }: { platform: Platform }) {
  return platform === 'android'
    ? <ol className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, fontSize: 14 }}>
        <li>Download the APK on your phone and open it.</li>
        <li>If asked, allow your browser or Files app to install unknown apps.</li>
        <li>Tap Install. Later updates come from Settings → Software Update inside VELORA, and keep your library and settings.</li>
        <li>Optional: compare the SHA-256 above with the downloaded file's.</li>
      </ol>
    : <ol className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, fontSize: 14 }}>
        <li>Install <a href="https://altstore.io" target="_blank" rel="noreferrer">AltStore</a> or <a href="https://sidestore.io" target="_blank" rel="noreferrer">SideStore</a> on your iPhone (they sign apps with your own Apple ID).</li>
        <li>Add the VELORA source below; AltStore and SideStore then show updates as they're released. Or download the IPA and open it in either app.</li>
        <li>With a free Apple ID, apps must be refreshed every 7 days (AltStore and SideStore do this for you) and only 3 sideloaded apps can be active at once.</li>
        <li>Updating through the same app with the same Apple ID keeps your library and settings.</li>
      </ol>
}

export default function DownloadCentre() {
  const data = useReleases()
  const fallback = useBuilds()
  const [channel, setChannel] = useState<Channel>('stable')
  const lists = data.state === 'ready' ? data.releases : null
  const hasAny = !!lists && (lists.android.length > 0 || lists.ios.length > 0)

  return <div className="wrap" style={{ paddingTop: 34, paddingBottom: 60 }}>
    <div className="eyebrow">Download</div>
    <h1 className="h2" style={{ marginBottom: 6 }}>Get VELORA</h1>
    <p className="muted" style={{ margin: 0 }}>Builds come straight from GitHub Releases, with checksums. Updates arrive inside the app.</p>

    {hasAny && <div className="chips" role="group" aria-label="Channel" style={{ marginTop: 18 }}>
      {(['stable', 'beta', 'alpha'] as Channel[]).map((c) => <button key={c} className="chip" aria-pressed={channel === c} onClick={() => setChannel(c)}>{c[0].toUpperCase() + c.slice(1)}</button>)}
      <span className="note" style={{ marginLeft: 6 }}>{CHANNEL_TEXT[channel]}</span>
    </div>}

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 22, marginTop: 20 }}>
      {(['android', 'ios'] as Platform[]).map((p) => {
        const list = lists?.[p] ?? []
        const r = latest(list, channel)
        return <section key={p} aria-label={NAMES[p]}>
          <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>{NAMES[p]}</h2>
          {r ? <ReleaseCard r={r} />
            : data.state === 'loading' ? <ReleaseCardSkeleton />
            : <div className="panel" style={{ padding: 20, display: 'grid', gap: 10 }}>
                <div style={{ fontWeight: 700 }}>VELORA {fallback[p].version} for {NAMES[p]}</div>
                <div className="muted" style={{ fontSize: 13.5 }}>{hasAny ? `No ${channel} build for ${NAMES[p]} yet.` : 'Test build. GitHub releases will appear here once published.'}</div>
                <a className="btn primary" style={{ justifySelf: 'start' }} href={fallback[p].url} download onClick={() => trackDownload(p)}>Download {p === 'android' ? 'APK' : 'IPA'}{fallback[p].size ? ` · ${fallback[p].size}` : ''}</a>
              </div>}
          <History list={list.filter((x) => ['stable', 'beta', 'alpha'].slice(0, ['stable', 'beta', 'alpha'].indexOf(channel) + 1).includes(x.channel))} />
          <h3 style={{ fontSize: 15, margin: '18px 0 8px' }}>How to install</h3>
          <Guide platform={p} />
          {p === 'ios' && <div className="panel" style={{ padding: 14, marginTop: 12, display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>AltStore and SideStore source</div>
            <code style={{ fontSize: 12.5, wordBreak: 'break-all' }}>{SOURCE_URL}</code>
            <div className="chips">
              <button className="btn small" onClick={() => copy(SOURCE_URL, 'Source link')}>Copy source link</button>
              <a className="btn small" href={`altstore://source?url=${encodeURIComponent(SOURCE_URL)}`}>Add to AltStore</a>
              <a className="btn small" href={`sidestore://source?url=${encodeURIComponent(SOURCE_URL)}`}>Add to SideStore</a>
            </div>
            <div className="note">If the Add buttons don't open the app, copy the link and add it under Sources.</div>
          </div>}
        </section>
      })}
    </div>
    {data.state === 'unavailable' && <p className="note" style={{ marginTop: 18 }}>The release service couldn't be reached, so the current test builds are shown.</p>}
    <p className="note" style={{ marginTop: 24 }}>VELORA is based on BitChord by Kushagra Singh and is licensed under GPL-3.0. Source code: <a href="https://github.com/shaiksajidhussain/velora-android" target="_blank" rel="noreferrer">Android</a> · <a href="https://github.com/shaiksajidhussain/velora" target="_blank" rel="noreferrer">iOS</a>.</p>
  </div>
}
