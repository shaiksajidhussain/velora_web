import { useEffect, type ReactNode } from 'react'

const GH = 'https://github.com/shaiksajidhussain'
const APP_REPO = `${GH}/velora`
const ANDROID_REPO = `${GH}/velora-android`
const SITE_REPO = `${GH}/velora_web`

export function Page({ eyebrow, title, lead, doc, children }: { eyebrow: string; title: string; lead?: string; doc: string; children: ReactNode }) {
  useEffect(() => {
    const old = document.title
    document.title = `${doc} · Velora Music`
    return () => { document.title = old }
  }, [doc])
  return (
    <section className="block" style={{ borderTop: 0 }}>
      <div className="wrap prose">
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="h2" style={{ fontSize: 'clamp(32px, 4vw, 52px)' }}>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        {children}
      </div>
    </section>
  )
}

export const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

/* ------------------------------------------------------------------ Install */
export function InstallPage() {
  return (
    <Page eyebrow="Install" doc="How to install" title="How to install VELORA" lead="VELORA is not in the App Store or Google Play yet, so you install it from this site. It takes a few minutes.">
      <div className="callout"><strong>No computer?</strong> On iOS 27 or later you can do it all on your iPhone. <a href="#/sideload">Follow the no-computer guide</a>.</div>

      <h2>iPhone (iOS 26 or later)</h2>
      <p>On iPhone, VELORA is installed with a sideloading tool that signs the app with your own Apple ID. These tools are made by other people, so follow each tool's own guide for the exact steps. The usual way with Sideloadly:</p>
      <ol className="steps">
        <li>Download the <strong>iPhone (.ipa)</strong> file from the <a href="#/download">Download page</a>.</li>
        <li>Install a sideloading tool on your computer: <Ext href="https://sideloadly.io">Sideloadly</Ext>, <Ext href="https://altstore.io">AltStore</Ext> or <Ext href="https://sidestore.io">SideStore</Ext>.</li>
        <li>Connect your iPhone, open the tool, choose the .ipa file and sign in with your Apple ID.</li>
        <li>On your iPhone, turn on <strong>Developer Mode</strong> in Settings, Privacy &amp; Security if it asks you to, then restart when it says so.</li>
        <li>If iOS says the developer is not trusted, open Settings, General, VPN &amp; Device Management and trust your Apple ID.</li>
        <li>Open VELORA.</li>
      </ol>
      <div className="callout"><strong>Good to know.</strong> An app signed with a free Apple ID stops opening after about 7 days. Open your sideloading tool and refresh the app to keep it working. A free Apple ID also limits how many sideloaded apps you can have at once. Use an Apple ID you are comfortable using with these tools.</div>

      <h2>Android</h2>
      <ol className="steps">
        <li>Download the <strong>Android (.apk)</strong> file from the <a href="#/download">Download page</a>.</li>
        <li>Open the file. If Android asks, allow installs from the browser or Files app you used.</li>
        <li>Tap <strong>Install</strong>. If Google Play Protect warns that the app is not from the Play Store, that is expected for apps installed this way.</li>
        <li>Open VELORA.</li>
      </ol>

      <h2>Updating</h2>
      <p>When a new version comes out, download it from this site and install it over the old one. Your settings are kept. The <a href="#/changelog">What's new</a> page lists every release.</p>
      <p><a className="btn" href="#/download">Go to the downloads</a> <a className="btn" href="#/faq">Read the FAQ</a></p>
    </Page>
  )
}

/* --------------------------------------------------------------------- FAQ */
const QA: [string, ReactNode][] = [
  ['Is VELORA free?', 'Yes. VELORA is free to download and use.'],
  ['Why is it not in the App Store?', 'VELORA is a young project and is not in the App Store or Google Play yet. On iPhone it is installed with a sideloading tool, and on Android you install the APK. The install guide has the steps.'],
  ['Which phones does it work on?', 'iPhone with iOS 26 or later, and 64-bit Android phones.'],
  ['Where does the music come from?', 'VELORA plays through YouTube Music, so what you can play depends on it. The previews on this website use made-up songs and audio made in your browser.'],
  ['Do I need a YouTube Music account?', 'You can browse without one. Signing in to YouTube Music gives you recommendations made for you.'],
  ['What makes VELORA different?', 'You choose how it looks: 34 Home layouts, 13 Now Playing styles, 20 themes, lyrics styles, and a Home Studio where every section gets its own layout. See the Compare page.'],
  ['My iPhone app stopped opening after a week.', 'Apps signed with a free Apple ID last about 7 days. Open your sideloading tool and refresh VELORA.'],
  ['My phone gets warm and the app lags.', 'VELORA has a Cool mode that switches on by itself when the phone is warm or in Battery Saver. It pauses decorative motion so scrolling and playback stay smooth. There is no button to press.'],
  ['Is VELORA open source?', <>Yes. It is built on <Ext href="https://github.com/kushagrasinghx/BitChord">BitChord</Ext> by Kushagra Singh and shared under GPL-3.0. The code is on <Ext href={APP_REPO}>GitHub</Ext>.</>],
  ['How do I report a bug or ask for a layout?', <>Open an issue on GitHub. See the <a href="#/contact">Contact page</a>.</>],
  ['What do you collect about me?', <>Almost nothing. Read the <a href="#/privacy">Privacy page</a>.</>],
]

export function FaqPage() {
  return (
    <Page eyebrow="FAQ" doc="FAQ" title="Questions, answered" lead="Short answers about Velora Music.">
      <div className="faq">
        {QA.map(([q, a]) => (
          <details key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </div>
    </Page>
  )
}

/* -------------------------------------------------------------- What's new */
const RELEASES: { when: string; ver: string; items: string[] }[] = [
  { when: 'Dec 7, 2026', ver: 'iPhone 1.0.12 · Android 1.0.9', items: ['Cool mode: when your phone warms up or Battery Saver is on, VELORA pauses decorative motion (loading shimmers, pulsing dots, lyric glow, the turning record) so scrolling and playback stay smooth. It comes back when the phone cools.'] },
  { when: 'Dec 7, 2026', ver: 'iPhone 1.0.11 · Android 1.0.8', items: ['Home Studio: choose Opening or Normal for each section, with one list of styles.', 'Artist First shows the song name only, in a lighter white.', 'Radio Dial no longer shows channel labels.'] },
  { when: 'Dec 6, 2026', ver: 'iPhone 1.0.10', items: ['Home Studio: Shuffle styles at the top.', 'Card Deck loses its light card edges.'] },
  { when: 'Dec 6, 2026', ver: 'iPhone 1.0.9', items: ['Home Studio: every layout can be used as a section style.', 'A More Music section, and new layouts that scroll sideways.'] },
  { when: 'Dec 6, 2026', ver: 'iPhone 1.0.8', items: ['A Liked Songs box in Recents, and a Liked Songs row.', 'Home Studio and eight new Home layouts.'] },
  { when: 'Dec 6, 2026', ver: 'iPhone 1.0.7', items: ['Lyrics open and close without lag while a song plays.'] },
  { when: 'Dec 5, 2026', ver: 'iPhone 1.0.6', items: ['Two new backgrounds, Artwork Silk and Artwork Liquid, in the colours of the cover that is playing.'] },
]

export function ChangelogPage() {
  return (
    <Page eyebrow="What's new" doc="What's new" title="What's new in VELORA" lead="Recent releases, newest first. Every release is also on GitHub.">
      <div className="rel">
        {RELEASES.map((r) => (
          <article key={r.ver}>
            <header><strong>{r.ver}</strong><span>{r.when}</span></header>
            <ul>{r.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </article>
        ))}
      </div>
      <p><Ext href={`${APP_REPO}/releases`}>All iPhone releases on GitHub</Ext> · <Ext href={`${ANDROID_REPO}/releases`}>All Android releases on GitHub</Ext></p>
    </Page>
  )
}

/* ----------------------------------------------------------------- Privacy */
export function PrivacyPage() {
  return (
    <Page eyebrow="Privacy" doc="Privacy" title="Privacy" lead="A plain-language summary of what VELORA and this website do with your data. Last updated December 2026.">
      <h2>This website</h2>
      <ul>
        <li>It counts visits and download clicks as <strong>daily totals</strong>. The count stores no name, no account and no cookie, and the site does not count you at all if your browser sends Do Not Track.</li>
        <li>The Playground and previews run in your browser. The songs are made up and the audio is made on your device.</li>
        <li>The demo video comes from YouTube and loads only after you press play, using YouTube's privacy-enhanced player.</li>
        <li>Like any website, our hosting provider (Vercel) handles the technical requests your browser sends, such as your IP address, to serve the pages.</li>
      </ul>

      <h2>The VELORA apps</h2>
      <ul>
        <li>VELORA has <strong>no advertising or analytics tools</strong> built in. Your settings, themes and Home Studio choices are stored on your phone.</li>
        <li><strong>YouTube Music.</strong> Music is played through YouTube Music. If you sign in, you sign in on Google's own page inside the app, and the login stays on your device.</li>
        <li><strong>Lyrics.</strong> To find lyrics, VELORA sends the song's title, artist and length to lyrics services.</li>
        <li><strong>Discord (optional).</strong> If you turn on Discord activity, you sign in to Discord and the token is kept in your phone's secure storage and sent only to Discord.</li>
        <li><strong>Updates.</strong> The app asks this website whether a newer version exists. That request tells it which phone type and release channel you use.</li>
      </ul>

      <h2>Questions</h2>
      <p>This is a summary, not legal advice. If something here is unclear or out of date, <a href="#/contact">tell us</a>.</p>
    </Page>
  )
}

/* ---------------------------------------------------------------- Contact */
export function ContactPage() {
  return (
    <Page eyebrow="Contact" doc="Contact" title="Contact and feedback" lead="Found a bug, want a new layout, or have a question? The best place is GitHub. It is public, so others can see the answer too.">
      <div className="cmp-ahead">
        <div className="cmp-card"><strong>iPhone app</strong><p>Bugs and ideas for the iPhone app.</p><p><Ext href={`${APP_REPO}/issues/new`}>Open an issue</Ext></p></div>
        <div className="cmp-card"><strong>Android app</strong><p>Bugs and ideas for the Android app.</p><p><Ext href={`${ANDROID_REPO}/issues/new`}>Open an issue</Ext></p></div>
        <div className="cmp-card"><strong>This website</strong><p>Something wrong on this site, or a comparison that is out of date.</p><p><Ext href={`${SITE_REPO}/issues/new`}>Open an issue</Ext></p></div>
      </div>
      <p style={{ marginTop: 28 }}>When you report a bug, please say your phone model, the VELORA version (see Settings in the app) and what you did just before it happened. A screenshot helps.</p>
      <p>Like VELORA? <Ext href={APP_REPO}>Star it on GitHub</Ext>. It helps other people find it.</p>
    </Page>
  )
}
