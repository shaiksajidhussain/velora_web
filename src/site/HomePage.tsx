import { useState } from 'react'
import { Phone } from '../phone/Phone'
import type { PlayerPane, Screen } from '../phone/context'
import { applyPack, setAppearance, useAppearance } from '../engine/appearance'
import {
  BACKGROUNDS, COUNTS, HOME_STYLES, LIBRARY_STYLES, PACKS, PLAYER_STYLES, PROGRESS_STYLES, THEMES,
  type PlayerStyle, type ThemeId,
} from '../engine/definitions'
import { BackgroundSwatch, Gallery, Lazy, PartsProvider, ThemeSwatch, Thumb } from './previews'
import { PackCard } from './AppearancePanel'
import { Controls, ProgressBar } from '../phone/parts'
import { useCurrentTrack } from '../engine/player'
import { useBuilds } from './downloads'
import { trackDownload } from './track'
import { usePublicCounts } from './counts'
import { Skel } from './Skeleton'
import { Showcase } from './Showcase'

const QUICK_THEMES: ThemeId[] = ['dark', 'oled', 'amethyst', 'ocean', 'porcelain', 'espresso', 'roseQuartz', 'titanium']
const QUICK_PLAYERS: PlayerStyle[] = ['cinematic', 'vinyl', 'orbitGlass', 'typographyFirst', 'glass', 'hiFiStudio']

type Nav = { screen: Screen; player: boolean; pane: PlayerPane; n: number }
const useNav = (screen: Screen, player = false): [Nav, (s: Screen, p?: boolean, pane?: PlayerPane) => void] => {
  const [nav, set] = useState<Nav>({ screen, player, pane: 'player', n: 0 })
  return [nav, (s, p = false, pane = 'player') => set((v) => ({ screen: s, player: p, pane, n: v.n + 1 }))]
}

function PhoneBesides({ nav, width = 340 }: { nav: Nav; width?: number }) {
  return <div className="sticky-phone"><Lazy height={(width * 870) / 416}><Phone width={width} nav={nav} screen={nav.screen} player={nav.player} label="Live VELORA preview" /></Lazy></div>
}

export function HomePage() {
  const a = useAppearance()
  const [heroNav, goHero] = useNav('home')
  const [playerNav] = useNav('home', true)
  const [libNav] = useNav('library')
  const [homeNav, goHome] = useNav('home')
  const track = useCurrentTrack()
  const builds = useBuilds()
  const counts = usePublicCounts()
  return <>
    <div className="wrap">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">VELORA for iPhone and Android</div>
          <h1 className="h1">Feel every sound.<br /><span className="muted">Then make it yours.</span></h1>
          <p className="lead">{COUNTS.home} Home layouts, {COUNTS.player} players, {COUNTS.themes} themes and {COUNTS.packs} Experience Packs. The phone beside this text is a live VELORA: tap through it, play a song, change its look.</p>
          <div style={{ marginTop: 26 }}>
            <div className="faint" style={{ fontSize: 12, marginBottom: 8 }}>Theme</div>
            <div className="chips">{QUICK_THEMES.map((t) => <button key={t} className="chip" aria-pressed={a.theme === t} onClick={() => setAppearance({ theme: t })}>{THEMES.find((x) => x.id === t)!.title}</button>)}</div>
            <div className="faint" style={{ fontSize: 12, margin: '16px 0 8px' }}>Player</div>
            <div className="chips">{QUICK_PLAYERS.map((p) => <button key={p} className="chip" aria-pressed={a.player === p} onClick={() => { setAppearance({ player: p }); goHero('home', true) }}>{PLAYER_STYLES.find((x) => x.id === p)!.title}</button>)}</div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 30, flexWrap: 'wrap' }}>
            <a className="btn primary" href="#/playground">Open the Playground</a>
            <button className="btn" onClick={() => goHero('home', true)}>Open Now Playing</button>
            <button className="btn" onClick={() => setAppearance({ platform: a.platform === 'ios' ? 'android' : 'ios' })}>Show on {a.platform === 'ios' ? 'Android' : 'iOS'}</button>
          </div>
          <div className="downloads">
            <a className="dl" href={builds.ios.url} download onClick={() => trackDownload('ios')}>
              <span className="t">Download for iPhone</span>
              <span className="s">{!builds.loaded ? <Skel w="85%" h={12} style={{ marginTop: 3 }} /> : ['IPA', builds.ios.version, builds.ios.size, 'iOS 26+', 'install with AltStore, SideStore or Sideloadly'].filter(Boolean).join(' · ')}</span>
            </a>
            <a className="dl" href={builds.android.url} download onClick={() => trackDownload('android')}>
              <span className="t">Download for Android</span>
              <span className="s">{!builds.loaded ? <Skel w="70%" h={12} style={{ marginTop: 3 }} /> : ['APK', builds.android.version, builds.android.size, '64-bit phones'].filter(Boolean).join(' · ')}</span>
            </a>
          </div>
          {counts && (counts.downloads !== null || (counts.views !== null && counts.views > 0)) && <p className="note dl-count" style={{ marginTop: 14 }}>
            {[counts.downloads !== null && `${counts.downloads.toLocaleString()} downloads`, counts.views ? `${counts.views.toLocaleString()} visits${counts.since ? ` since ${new Date(counts.since).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ''}` : null].filter(Boolean).join(' · ')}
          </p>}
          <p className="note" style={{ marginTop: 18 }}>Playback is simulated: the demo songs are made up and their sound is synthesised in your browser.</p>
        </div>
        <Phone width={360} nav={heroNav} label="Live VELORA preview" />
      </section>
    </div>

    <Showcase />

    <section className="block">
      <div className="wrap">
        <div className="eyebrow">Experience Packs</div>
        <h2 className="h2">One tap, a whole new VELORA.</h2>
        <p className="lead">A pack sets the theme, background, Home, Library and player together. Every part can still be changed afterwards.</p>
        <div className="hscroll" style={{ display: 'flex', gap: 14, overflowX: 'auto', marginTop: 26, paddingBottom: 6 }}>
          {PACKS.map((p) => <div key={p.id} style={{ flex: 'none', width: 230 }}><PackCard id={p.id} active={a.pack === p.id} onPick={() => { applyPack(p.id); goHero('home') }} /></div>)}
        </div>
        <a className="btn" href="#/packs" style={{ marginTop: 18 }}>See every pack, part by part</a>
      </div>
    </section>

    <section className="block">
      <div className="wrap split">
        <div>
          <div className="eyebrow">Home</div>
          <h2 className="h2">{COUNTS.home} ways to open the app.</h2>
          <p className="lead">The same feed (top picks, stations, mixes, albums and artists) arranged thirty-four ways, from a dated front page to a crate of records.</p>
          <div style={{ marginTop: 26 }}><Gallery label="Home layouts" options={HOME_STYLES} value={a.home} onPick={(home) => { setAppearance({ home }); goHome('home') }}
            picture={(home) => <Thumb override={{ home }} width={150} />} /></div>
        </div>
        <PhoneBesides nav={homeNav} />
      </div>
    </section>

    <section className="block">
      <div className="wrap split reverse">
        <PhoneBesides nav={playerNav} />
        <div>
          <div className="eyebrow">Now Playing</div>
          <h2 className="h2">{COUNTS.player} players, one set of controls.</h2>
          <p className="lead">A record with a tonearm, a cover in orbit, a title set in pure black. Each layout plays the same song, with the same gestures.</p>
          <div style={{ marginTop: 26 }}><Gallery label="Now Playing layouts" options={PLAYER_STYLES} value={a.player} onPick={(player) => setAppearance({ player })}
            picture={(player) => <Thumb override={{ player }} width={150} crop={760} player />} /></div>
        </div>
      </div>
    </section>

    <section className="block">
      <div className="wrap">
        <div className="eyebrow">Progress Bar Studio</div>
        <h2 className="h2">{COUNTS.progress} progress bars. Drag any of them.</h2>
        <p className="lead">Every bar below follows “{track.title}”. Wave and Spectrum are still, decorative shapes, not a reading of the audio, exactly as the apps label them.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14, marginTop: 26 }}>
          <PartsProvider dark>
            {PROGRESS_STYLES.map((p) => <div key={p.id} className="tile" data-on={a.progress.style === p.id} style={{ cursor: 'default', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div><div className="t">{p.title}</div><div className="s">{p.summary}</div></div>
                <button className="btn small" aria-pressed={a.progress.style === p.id} onClick={() => setAppearance({ progress: { ...a.progress, style: p.id } })}>{a.progress.style === p.id ? 'In use' : 'Use'}</button>
              </div>
              <div style={{ background: '#0c0c0f', borderRadius: 12, padding: '12px 16px' }}><ProgressBar options={{ style: p.id }} compact /></div>
            </div>)}
          </PartsProvider>
        </div>
        <div style={{ maxWidth: 380, margin: '26px auto 0', background: 'linear-gradient(#24182a, #0f0b12)', borderRadius: 22, padding: '16px 20px' }}>
          <PartsProvider dark><Controls color="#fff" playFill="#fff" playInk="#111" /></PartsProvider>
        </div>
      </div>
    </section>

    <section className="block">
      <div className="wrap">
        <div className="eyebrow">Themes and backgrounds</div>
        <h2 className="h2">{COUNTS.themes} themes, {COUNTS.backgrounds} still backgrounds.</h2>
        <p className="lead">Every background is drawn once and held still, so an idle screen costs nothing. Pick one and the phones on this page change with it.</p>
        <div style={{ marginTop: 26 }}><Gallery label="Themes" options={THEMES} value={a.theme} onPick={(theme) => setAppearance({ theme })} picture={(theme) => <ThemeSwatch override={{ theme }} />} /></div>
        <div style={{ marginTop: 26 }}><Gallery label="Backgrounds" options={BACKGROUNDS} value={a.background} onPick={(background) => setAppearance({ background })} picture={(background) => <BackgroundSwatch override={{ background }} />} /></div>
        <a className="btn" href="#/studio" style={{ marginTop: 22 }}>Build your own in Theme Studio</a>
      </div>
    </section>

    <section className="block">
      <div className="wrap split">
        <div>
          <div className="eyebrow">Library</div>
          <h2 className="h2">Your collection, six ways.</h2>
          <p className="lead">From a dense numbered index to a wall of cinema posters, independent of Home and the player.</p>
          <div style={{ marginTop: 26 }}><Gallery label="Library layouts" options={LIBRARY_STYLES} value={a.library} onPick={(library) => setAppearance({ library })}
            picture={(library) => <Thumb override={{ library }} width={150} screen="library" />} /></div>
        </div>
        <PhoneBesides nav={libNav} />
      </div>
    </section>

    <section className="block">
      <div className="wrap" style={{ textAlign: 'center' }}>
        <h2 className="h2">Everything, in one place.</h2>
        <p className="lead" style={{ margin: '0 auto' }}>The Playground holds every control: compare two looks side by side, go full screen, save a look or share it as a link.</p>
        <a className="btn primary" href="#/playground" style={{ marginTop: 24 }}>Open the Playground</a>
      </div>
    </section>
  </>
}
