// Demonstration content: original, made-up releases with artwork generated here as SVG.
// No real artists, covers or recordings are used.

export type Palette = { bg: string; accent: string; wash: string; ink: string }
export type ArtKind = 'sun' | 'waves' | 'blocks' | 'rings' | 'stripes' | 'orb' | 'arches' | 'type' | 'grid' | 'bloom'

export type Track = {
  id: string; title: string; artist: string; album: string; year: number
  duration: number; kind: ArtKind; palette: Palette; explicit?: boolean
  /** Synth voice: root note (MIDI), tempo, mode. */
  root: number; bpm: number; minor: boolean
}

const t = (id: string, title: string, artist: string, album: string, year: number, duration: number, kind: ArtKind,
  bg: string, accent: string, wash: string, ink: string, root: number, bpm: number, minor: boolean, explicit = false): Track =>
  ({ id, title, artist, album, year, duration, kind, palette: { bg, accent, wash, ink }, root, bpm, minor, explicit })

export const TRACKS: Track[] = [
  t('t1', 'Glass Harbour', 'Nadia Venn', 'Low Tide Letters', 2026, 214, 'sun', '#1B1F3B', '#FF8A5B', '#F2C14E', '#FFF4E6', 57, 84, false),
  t('t2', 'Paper Satellites', 'The Quiet Arcs', 'Orbit Diaries', 2025, 236, 'rings', '#0E2A33', '#5EE6D0', '#2F6F7A', '#E6FFFB', 62, 96, true),
  t('t3', 'Copper Sun', 'Odessa Hale', 'Copper Sun', 2026, 198, 'arches', '#3A1A12', '#F0A04B', '#B5462F', '#FFE8D1', 60, 90, false, true),
  t('t4', 'Midnight Ferry', 'Lumen & Rye', 'Night Crossings', 2024, 251, 'waves', '#0B1530', '#7FA7FF', '#3D3F8F', '#EAF0FF', 55, 78, true),
  t('t5', 'Velvet Static', 'Koa Marlow', 'Velvet Static', 2026, 187, 'stripes', '#2A0F2E', '#FF5FA2', '#7B2CBF', '#FFE6F3', 64, 108, true),
  t('t6', 'Northbound', 'Field Atlas', 'Cartography', 2025, 223, 'grid', '#E9E4D8', '#2B4C7E', '#C9B79C', '#1D2433', 59, 100, false),
  t('t7', 'Slow Bloom', 'Iris Calder', 'Greenhouse', 2026, 242, 'bloom', '#12271D', '#8EE3A8', '#3F7D5A', '#EFFFF4', 65, 72, false),
  t('t8', 'Neon Orchard', 'Static Gardens', 'Neon Orchard', 2025, 205, 'blocks', '#141414', '#D7FF3E', '#FF6B35', '#F5F5F5', 58, 118, true, true),
  t('t9', 'Afterlight', 'Mira Solén', 'Afterlight', 2026, 229, 'orb', '#26103F', '#FFB547', '#E5487F', '#FFF1DC', 61, 88, false),
  t('t10', 'Tidal Hymn', 'Hollow Pines', 'Salt & Cedar', 2024, 266, 'waves', '#E7F0F2', '#1E6B7A', '#9CC9D1', '#0E2A30', 56, 70, true),
  t('t11', 'Saffron Avenue', 'Rao Ensemble', 'City of Bells', 2026, 218, 'type', '#F4B33D', '#8C1C13', '#E86A17', '#2A0E06', 63, 104, false),
  t('t12', 'Blue Hour Waltz', 'Elodie March', 'Small Hours', 2025, 201, 'rings', '#1D2B53', '#F7C8D0', '#5B6FA8', '#F4F6FF', 60, 81, false),
]

export const trackById = (id: string) => TRACKS.find((x) => x.id === id) ?? TRACKS[0]

export type Artist = { id: string; name: string; hue: number; listeners: string }
export const ARTISTS: Artist[] = [
  { id: 'a1', name: 'Nadia Venn', hue: 18, listeners: '2.4M monthly listeners' },
  { id: 'a2', name: 'Odessa Hale', hue: 32, listeners: '1.1M monthly listeners' },
  { id: 'a3', name: 'Koa Marlow', hue: 320, listeners: '860K monthly listeners' },
  { id: 'a4', name: 'Field Atlas', hue: 215, listeners: '640K monthly listeners' },
  { id: 'a5', name: 'Iris Calder', hue: 140, listeners: '1.8M monthly listeners' },
  { id: 'a6', name: 'Mira Solén', hue: 275, listeners: '3.0M monthly listeners' },
  { id: 'a7', name: 'Lumen & Rye', hue: 228, listeners: '420K monthly listeners' },
  { id: 'a8', name: 'Rao Ensemble', hue: 40, listeners: '510K monthly listeners' },
]

/** A shelf item: a release, a mix, a station or an artist. `track` picks the artwork. */
export type Item = { id: string; title: string; subtitle: string; track: string; kind: 'album' | 'single' | 'playlist' | 'mix' | 'station' | 'artist'; label?: string; artist?: string }

const rel = (tr: Track, kind: Item['kind'] = 'album'): Item =>
  ({ id: 'r' + tr.id, title: kind === 'single' ? tr.title : tr.album, subtitle: `${kind === 'single' ? 'Single' : 'Album'} · ${tr.artist}`, track: tr.id, kind })

export type Section = { id: string; eyebrow?: string; title: string; items: Item[] }

const T = TRACKS
export const HOME_FEED: Section[] = [
  { id: 'picks', eyebrow: 'Fresh for you', title: 'Top Picks for You', items: [
    { id: 'p1', title: 'Afterlight', subtitle: 'New from Mira Solén', track: 't9', kind: 'album', label: 'New release' },
    { id: 'p2', title: 'Daily Mix 1', subtitle: 'Nadia Venn, Odessa Hale and more', track: 't1', kind: 'mix', label: 'Made for you' },
    { id: 'p3', title: 'Copper Sun', subtitle: 'Odessa Hale · 2026', track: 't3', kind: 'single', label: 'Trending' },
    { id: 'p4', title: 'Slow Bloom', subtitle: 'Iris Calder', track: 't7', kind: 'single', label: 'Mood' },
  ] },
  { id: 'discovery', eyebrow: 'Radio', title: 'Discovery Station', items: [
    { id: 'd1', title: 'Discovery Station', subtitle: 'New sounds close to your taste', track: 't2', kind: 'station' },
    { id: 'd2', title: 'Late Night Discovery', subtitle: 'Calm finds after dark', track: 't4', kind: 'station' },
    { id: 'd3', title: 'Global Discovery', subtitle: 'From every corner', track: 't11', kind: 'station' },
  ] },
  { id: 'yourStation', eyebrow: 'Radio', title: 'Your Station', items: [
    { id: 's1', title: 'Your Station', subtitle: 'Endless music based on what you play', track: 't9', kind: 'station' },
    { id: 's2', title: 'Nadia Venn Radio', subtitle: 'With Lumen & Rye, Elodie March', track: 't1', kind: 'station' },
    { id: 's3', title: 'Focus Radio', subtitle: 'Instrumental and steady', track: 't6', kind: 'station' },
  ] },
  { id: 'recent', eyebrow: 'Jump back in', title: 'Recently Played', items: [rel(T[0]), rel(T[4], 'single'), rel(T[3]), rel(T[7]), rel(T[11]), rel(T[5])] },
  { id: 'madeForYou', eyebrow: 'Personal', title: 'Made for You', items: [
    { id: 'm1', title: 'Discover Weekly', subtitle: 'Updated every Monday', track: 't5', kind: 'playlist' },
    { id: 'm2', title: 'Release Radar', subtitle: 'New from artists you follow', track: 't3', kind: 'playlist' },
    { id: 'm3', title: 'Replay 26', subtitle: 'Your year so far', track: 't8', kind: 'playlist' },
    { id: 'm4', title: 'Chill Mix', subtitle: 'Soft and slow', track: 't10', kind: 'playlist' },
    { id: 'm5', title: 'Focus Flow', subtitle: 'Keep going', track: 't6', kind: 'playlist' },
  ] },
  { id: 'albums', eyebrow: 'Albums & singles', title: 'Recommended Albums', items: [rel(T[8]), rel(T[1]), rel(T[6]), rel(T[10]), rel(T[2]), rel(T[9])] },
  { id: 'artists', eyebrow: 'People', title: 'Artists', items: ARTISTS.map((a, i) => ({ id: a.id, title: a.name, subtitle: 'Artist', track: T[i % T.length].id, kind: 'artist' as const, artist: a.id })) },
  { id: 'daily', eyebrow: 'Every day', title: 'Daily Mixes', items: [1, 2, 3, 4, 5].map((n) => ({
    id: 'dm' + n, title: `Daily Mix ${n}`, subtitle: [T[n].artist, T[n + 3].artist].join(', ') + ' and more', track: T[n * 2 % 12].id, kind: 'mix' as const,
  })) },
]

/** Original lines, written for this demo. */
const LYRIC_SETS = [
  ['The harbour lights are folding into blue', 'I keep a little silence here for you', 'Every boat that leaves is coming home', 'Every wave remembers what it owns',
    'So hold the night a moment longer', 'Let the tide decide', 'We were paper, we were thunder', 'Lit up from inside',
    'The radio is humming something new', 'I keep a little silence here for you', 'Every road that bends is coming round', 'Every quiet has a sound'],
  ['Count the satellites like sheep', 'Paper planets, half asleep', 'You said the sky was only glass', 'And everything we love will pass',
    'But we are orbiting tonight', 'Two small engines made of light', 'Turn the dial and find the hum', 'Here it comes, here it comes',
    'Copper on the windowsill', 'Morning waiting, holding still', 'We are orbiting tonight', 'Two small engines made of light'],
  ['Slow, slow, the garden knows', 'Every colour comes and goes', 'Rain on the roof like a metronome', 'Keeping time till we get home',
    'Open up, open up', 'Let the morning fill the cup', 'Bloom, bloom, in the quiet room', 'Nothing here is coming soon',
    'Only us and the afternoon', 'Only us and the afternoon', 'Slow, slow, the garden knows', 'Every colour comes and goes'],
]

export const lyricsFor = (track: Track): { time: number; text: string }[] => {
  const set = LYRIC_SETS[parseInt(track.id.slice(1)) % LYRIC_SETS.length]
  const start = 8, step = (track.duration - 30) / set.length
  return set.map((text, i) => ({ time: start + i * step, text }))
}

export const fmt = (s: number) => {
  const v = Math.max(0, Math.floor(s))
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`
}
