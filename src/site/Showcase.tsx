import { useState } from 'react'

const VIDEO_ID = 'hWYy5DSV__c'

const SHOTS: { file: string; alt: string; wide?: boolean }[] = [
  { file: '01-hero', alt: 'VELORA on three phones, each with a different Home layout' },
  { file: '03-trio', alt: 'Make it yours: layouts, themes and players on three phones' },
  { file: '04-studio', alt: 'Home Studio: build your own Home, section by section' },
  { file: '05-all-layouts', alt: 'All 34 Home layouts on one wall', wide: true },
  { file: '08-player-wall', alt: 'The Now Playing styles side by side', wide: true },
  { file: '09-player-trio', alt: 'Orbit, vinyl and typography Now Playing styles' },
  { file: '10-player-hero', alt: 'Make every song a scene: the vinyl and orbit players' },
  { file: '02-grid', alt: 'A grid of VELORA Home layouts in different themes' },
]

/** The demo video loads only when tapped, so the page stays light. */
function Demo() {
  const [on, setOn] = useState(false)
  return (
    <div className="demo">
      {on ? (
        <iframe title="VELORA demo" src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&playsinline=1`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" className="demo-play" onClick={() => setOn(true)} aria-label="Play the VELORA demo video">
          <img src={`https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className="demo-btn" aria-hidden="true">▶</span>
        </button>
      )}
    </div>
  )
}

export function Showcase() {
  return (
    <section className="block" id="showcase">
      <div className="wrap">
        <div className="eyebrow">See it</div>
        <h2 className="h2">VELORA, in motion and in pictures.</h2>
        <p className="lead">A short demo, then a look at the Home layouts, the Home Studio and the Now Playing styles.</p>
        <div className="showcase-top">
          <Demo />
        </div>
        <div className="shots">
          {SHOTS.map((s) => (
            <a key={s.file} className={`shot${s.wide ? ' wide' : ''}`} href={`${import.meta.env.BASE_URL}showcase/${s.file}.webp`} target="_blank" rel="noreferrer">
              <img src={`${import.meta.env.BASE_URL}showcase/${s.file}.webp`} alt={s.alt} loading="lazy" decoding="async" />
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
