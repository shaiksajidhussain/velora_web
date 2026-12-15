// The native apps' appearance vocabulary, ported value for value.
// Source of truth:
//   iOS      App/BitChord/DesignSystem/{AppearanceModels,AppearanceTheme,BackgroundEngine,
//            PersonalisationModels,ExperiencePacks,CustomThemes}.swift
//   Android  sharedUi/.../ui/velora/VeloraModels.kt (same raw values, titles and counts)
// Raw values are the stored values both apps read, so a configuration exported here opens there.

export type Option<K extends string> = { id: K; title: string; summary?: string }

const opts = <K extends string>(rows: [K, string, string?][]): Option<K>[] =>
  rows.map(([id, title, summary]) => ({ id, title, summary }))

// MARK: Themes (20 built in + the studio slot)

export type ThemeId =
  | 'system' | 'light' | 'dark' | 'oled' | 'adaptive' | 'custom'
  | 'amethyst' | 'crimson' | 'ocean' | 'emerald' | 'auroraFlow'
  | 'porcelain' | 'carbon' | 'softSage' | 'sandstone' | 'nordic' | 'midnightInk' | 'roseQuartz' | 'espresso' | 'titanium'
  | 'studio'

export const THEMES: Option<ThemeId>[] = opts([
  ['system', 'System'], ['light', 'Light'], ['dark', 'Dark'], ['oled', 'Pure OLED Black'],
  ['adaptive', 'Adaptive Artwork'], ['custom', 'Custom Accent'],
  ['amethyst', 'Amethyst'], ['crimson', 'Crimson'], ['ocean', 'Ocean'], ['emerald', 'Emerald'], ['auroraFlow', 'Aurora'],
  ['porcelain', 'Porcelain'], ['carbon', 'Carbon'], ['softSage', 'Soft Sage'], ['sandstone', 'Sandstone'],
  ['nordic', 'Nordic'], ['midnightInk', 'Midnight Ink'], ['roseQuartz', 'Rose Quartz'], ['espresso', 'Espresso'],
  ['titanium', 'Titanium'],
])
export const STUDIO_THEME: Option<ThemeId> = { id: 'studio', title: 'My Theme' }

/** canvas, elevated, accent (hex) and scheme, from AppearanceTheme.resolve. */
export const THEME_PALETTE: Record<Exclude<ThemeId, 'system' | 'adaptive' | 'custom' | 'studio'>, [number, number, number, 'dark' | 'light']> = {
  dark: [0x0a0a0c, 0x17171b, 0xffb547, 'dark'],
  light: [0xf6f5f2, 0xffffff, 0xc2410c, 'light'],
  oled: [0x000000, 0x0e0e10, 0xffb547, 'dark'],
  amethyst: [0x0d0716, 0x1b112b, 0xbf94ff, 'dark'],
  crimson: [0x120609, 0x241017, 0xff4d6d, 'dark'],
  ocean: [0x03121a, 0x0b2331, 0x3fd0e0, 'dark'],
  emerald: [0x04120c, 0x0c231a, 0x4ade9a, 'dark'],
  auroraFlow: [0x060914, 0x111a30, 0x6ee7b7, 'dark'],
  porcelain: [0xfafaf8, 0xffffff, 0x2b4c7e, 'light'],
  carbon: [0x111214, 0x1c1d20, 0xff7a45, 'dark'],
  softSage: [0xf1f4ef, 0xffffff, 0x4a7354, 'light'],
  sandstone: [0xf4eee6, 0xfffcf7, 0x8a5432, 'light'],
  nordic: [0xeef1f4, 0xffffff, 0x3b6e91, 'light'],
  midnightInk: [0x0b1020, 0x151b2e, 0x8fb3ff, 'dark'],
  roseQuartz: [0xf8eff0, 0xffffff, 0xa04862, 'light'],
  espresso: [0x17110d, 0x241b15, 0xd9a066, 'dark'],
  titanium: [0x1d1f22, 0x2a2d31, 0xc8d1dc, 'dark'],
}
export const DEFAULT_ACCENT = '#FFB547'

// MARK: Home layouts (20)

export type HomeStyle =
  | 'coverflow' | 'radioDial' | 'polaroidWall' | 'nativeElegance' | 'cinematic' | 'compactDaily'
  | 'ticketStubs' | 'topPicks' | 'quickPicks' | 'shortcutGrid' | 'moodGradient' | 'storyRings'
  | 'neonNight' | 'dailyMixTiles' | 'magazineCover' | 'vinylWall' | 'minimalMono' | 'mosaicFlow'
  | 'editorialStudio' | 'coverStories' | 'modularBento' | 'artistFirst' | 'galleryWall' | 'recordCrate'
  | 'cardDeck' | 'timeline' | 'mixtape' | 'filmStrip' | 'bookshelf' | 'spotlight'
  | 'chapters' | 'typeset' | 'glassGallery' | 'signature'
  | 'monthlyPulse' | 'soundIndex' | 'glassConsole' | 'hello' | 'softPress' | 'afterglow' | 'offset' | 'daylight' | 'orbit' | 'strata'

export const HOME_STYLES: Option<HomeStyle>[] = opts([
  ['monthlyPulse', 'Monthly Pulse', "Your month in a sentence, then your top artists and songs, ranked."],
  ['soundIndex', 'Sound Index', "A huge SOUNDS masthead on an orange glow; shelves as three wide rows under tracked headings."],
  ['glassConsole', 'Glass Console', "A glass control panel: a big play key ringed by like, next, shuffle and previous, with shortcuts below."],
  ['hello', 'Hello', "A warm greeting, then swipeable feature cards and rows with round play buttons."],
  ['softPress', 'Soft Press', "Soft, raised and pressed surfaces: a round cover set into a dish, with chunky keys."],
  ['afterglow', 'Afterglow', "One cover large with its own colour glowing around it, five small covers below."],
  ['offset', 'Offset', "Listen slowly: covers in an offset grid, large and small, dropped below the line."],
  ['daylight', 'Daylight', "A sky that follows the hour, a part-of-day headline and swipeable cards on soft pills."],
  ['orbit', 'Orbit', "Your artists as circles in orbit: the bigger the circle, the more minutes this month."],
  ['strata', 'Strata', "Every shelf a sheet laid over the one above it, in shades of green."],
  ['coverflow', 'Coverflow', 'A swipeable cover stage with depth while you swipe, then compact shelves.'],
  ['radioDial', 'Radio Dial', 'A tuning scale with the cover under the needle large, then numbered presets.'],
  ['polaroidWall', 'Polaroid Wall', 'Instant photos pinned at a slight tilt, captioned by hand in the white strip.'],
  ['nativeElegance', 'Native Elegance', 'System-native: calm cards and clear hierarchy.'],
  ['cinematic', 'Cinematic', 'A full-bleed hero and wide landscape cards, like opening titles.'],
  ['compactDaily', 'Compact Daily', 'The most on one screen: shortcuts and list rows, no hero.'],
  ['ticketStubs', 'Ticket Stubs', 'Each release on a ticket: the cover, Admit One and a numbered stub to tear.'],
  ['topPicks', 'Top Picks', "Tall picture cards for your top picks, then rows of square covers with the title under each."],
  ['quickPicks', 'Quick Picks', "Songs four to a column you swipe through, collections in a two-row grid, a label over every heading."],
  ['shortcutGrid', 'Shortcut Grid', "Filter chips over eight shortcut tiles two to a row, then big square cards on every shelf."],
  ['moodGradient', 'Mood Gradient', "Every shelf on a band of colour from its first cover, with large rounded cards and bold titles."],
  ['storyRings', 'Story Rings', "Round covers in glowing rings along the top, then tall picture cards you swipe through."],
  ['neonNight', 'Neon Night', "Near-black, covers outlined in neon glow, monospace labels and a softly pulsing dot."],
  ['dailyMixTiles', 'Daily Mix Tiles', "Big colour-blocked tiles, each with a large number and its cover inset at a tilt, two to a row."],
  ['magazineCover', 'Magazine Cover', "The opening as a magazine cover with a masthead and cover lines; every shelf an article spread."],
  ['vinylWall', 'Vinyl Wall', "Record sleeves hung on a wall, the lead one large, each with its disc peeking out above."],
  ['minimalMono', 'Minimal Mono', "Black and white only: grey covers, hairlines and large, light lowercase type."],
  ['mosaicFlow', 'Mosaic Flow', 'Artwork first: an asymmetric mosaic from edge to edge.'],
  ['editorialStudio', 'Editorial Studio', 'A dated front page: one lead story, then numbered lists under hairlines.'],
  ['coverStories', 'Cover Stories', 'One release per card, the cover filling the screen; swipe through each shelf.'],
  ['modularBento', 'Modular Bento', 'Tiles of different sizes, arranged like a bento box.'],
  ['artistFirst', 'Artist First', 'People before playlists: round portraits and artist-led cards.'],
  ['galleryWall', 'Gallery Wall', 'Covers hung like framed art: matted frames of mixed sizes, each with a placard.'],
  ['recordCrate', 'Record Crate', 'Record sleeves with the disc half out, flipped through sideways like a crate.'],
  ['cardDeck', 'Card Deck', 'Each shelf a deck of cards: the top card large, the rest stacked behind as you swipe.'],
  ['timeline', 'Timeline', 'Your listening along a line: each shelf a stop on a thin rail, read top to bottom.'],
  ['mixtape', 'Mixtape', 'Every release a cassette: the cover on the label, reels in the window, Side A and B.'],
  ['filmStrip', 'Film Strip', 'Covers as frames on a strip of film, sprocket holes and frame numbers along the edge.'],
  ['bookshelf', 'Bookshelf', 'Spines standing on a shelf, one cover facing out; pull any title from the row.'],
  ['spotlight', 'Spotlight', "One shelf at a time on a stage: switch shelves from the tabs, swipe the covers under the light."],
  ['chapters', 'Chapters', "Home as a book: every shelf a numbered chapter, and the page settles on each as you scroll."],
  ['typeset', 'Typeset', "Words first: titles set large like a type specimen, the cover a small plate beside them."],
  ['glassGallery', 'Glass Gallery', "Each shelf on a slab of glass over its own blurred covers, in two rows you slide through."],
  ['signature', 'VELORA Signature', "VELORA's own: arched artwork and a warm glow, in your theme's colours."],
])

// MARK: Now Playing layouts (13)

export type PlayerStyle =
  | 'cinematic' | 'classic' | 'vinyl' | 'glass' | 'essentialOLED' | 'fullBleed' | 'typographyFirst' | 'hiFiStudio'
  | 'lyricsFirst' | 'queueFocus' | 'orbitGlass' | 'portraitCinema' | 'softTouch'

export const PLAYER_STYLES: Option<PlayerStyle>[] = opts([
  ['cinematic', 'Cinematic', 'Full-bleed art dissolving into light.'],
  ['classic', 'Classic', 'A centred cover, clear controls and nothing in the way.'],
  ['vinyl', 'Vinyl Studio', "The cover as a record's label, with grooves and a tonearm. Turning is optional."],
  ['glass', 'Floating Glass Dock', 'The cover fills the screen; one compact glass panel holds everything else.'],
  ['essentialOLED', 'Essential OLED', 'True black, the cover and white type. Lightest on OLED and battery.'],
  ['fullBleed', 'Immersive Fullscreen', 'The cover edge to edge behind floating controls, with contrast from the cover.'],
  ['typographyFirst', 'Typography OLED', 'Pure black, the title set large; the cover is a small credit.'],
  ['hiFiStudio', 'Hi-Fi Studio', 'Stream format and quality, large time readouts and a row of keys.'],
  ['lyricsFirst', 'Lyrics First', 'Opens on synced lyrics at full size, with compact controls.'],
  ['queueFocus', 'Queue Focus', 'The song as a header card and the queue filling the screen.'],
  ['orbitGlass', 'Orbit Glass', 'A round cover in a glass ring of progress, the next and last songs either side.'],
  ['portraitCinema', 'Portrait Cinema', 'A tall poster of the cover, a round play key and the current lyric beneath.'],
  ['softTouch', 'Soft Touch', "Sculpted, soft-shadowed surfaces in pastel or your theme's colours."],
])

/** PlayerStyles.swift: layouts whose composition is the artwork's shape keep it. */
export const FIXED_ARTWORK: Partial<Record<PlayerStyle, string>> = {
  vinyl: 'a record with the cover as its label',
  orbitGlass: 'a round cover inside its ring',
  softTouch: 'a round, sculpted cover',
  glass: 'the cover filling the screen',
  fullBleed: 'the cover filling the screen',
  portraitCinema: 'the cover filling the screen',
}
export const NO_FULL_BLEED: PlayerStyle[] = ['essentialOLED', 'typographyFirst', 'hiFiStudio']

// MARK: Library (6)

export type LibraryAppearance = 'standard' | 'auroraGlass' | 'mosaicFlow' | 'liquidGlass' | 'posterWall' | 'index'
export const LIBRARY_STYLES: Option<LibraryAppearance>[] = opts([
  ['standard', 'Standard', 'Pinned shelves and your saved items, in your theme.'],
  ['auroraGlass', 'Aurora Glass', 'Frosted glass tiles over aurora light.'],
  ['mosaicFlow', 'Mosaic Flow', 'Artwork first, edge to edge.'],
  ['liquidGlass', 'Liquid Glass', 'Glass cards with a soft reflection on each.'],
  ['posterWall', 'Poster Wall', 'Tall one-sheet posters, like a cinema lobby.'],
  ['index', 'Index', 'A dense, numbered list: titles first, small artwork.'],
])

// MARK: Backgrounds (10)

export type AppBackground =
  | 'themeCanvas' | 'pureBlack' | 'silk' | 'liquidMetal' | 'liquid'
  | 'softBlush' | 'softLavender' | 'softMint' | 'softSky' | 'artworkAdaptive' | 'artworkSilk' | 'artworkLiquid'
  | 'crimsonGlow' | 'violetGlow' | 'oceanGlow' | 'emeraldGlow' | 'amberGlow' | 'artworkGlow'
  | 'violetHaze' | 'twilightBlur' | 'liquidViolet' | 'liquidOcean' | 'liquidSunset' | 'midnight' | 'deepPurple' | 'sunset' | 'forest'
  | 'starfield' | 'waves' | 'grain' | 'bokeh' | 'contour' | 'retroGrid' | 'vinylRings' | 'constellation' | 'sakura' | 'honeycomb' | 'rain'
export const BACKGROUNDS: Option<AppBackground>[] = opts([
  ['crimsonGlow', 'Crimson Glow', 'Red light from the top and bottom right, on black.'],
  ['violetGlow', 'Violet Glow', 'Violet light from the top and bottom right, on black.'],
  ['oceanGlow', 'Ocean Glow', 'Blue light from the top and bottom right, on black.'],
  ['emeraldGlow', 'Emerald Glow', 'Green light from the top and bottom right, on black.'],
  ['amberGlow', 'Amber Glow', 'Warm gold light from the top and bottom right, on black.'],
  ['artworkGlow', 'Artwork Glow', "The same two lights in the playing cover's colour."],
  ['violetHaze', 'Violet Haze', 'Frosted violet, blue and rose, softly blurred.'],
  ['twilightBlur', 'Twilight Blur', 'A blur of periwinkle and plum, like evening light.'],
  ['liquidViolet', 'Liquid Violet', 'Wet violet glass, pooling on deep purple.'],
  ['liquidOcean', 'Liquid Ocean', 'Wet blue and teal glass on deep water.'],
  ['liquidSunset', 'Liquid Sunset', 'Molten orange and pink glass.'],
  ['midnight', 'Midnight', 'Deep navy falling to black.'],
  ['deepPurple', 'Deep Purple', 'Rich purple with a violet glow.'],
  ['sunset', 'Sunset', 'Plum into ember, the last of the light.'],
  ['forest', 'Forest', 'Dark green with a soft glow.'],
  ['starfield', 'Stars', 'A still night sky.'],
  ['waves', 'Waves', 'Layered waves of blue and violet.'],
  ['grain', 'Grain', 'A dusky gradient with a film grain.'],
  ['bokeh', 'Bokeh', 'Soft circles of out-of-focus light.'],
  ['contour', 'Contour Lines', 'Fine map lines drifting across teal dark.'],
  ['retroGrid', 'Retro Grid', 'An eighties sunset over a neon grid.'],
  ['vinylRings', 'Vinyl Rings', 'The grooves of a record, catching the light.'],
  ['constellation', 'Constellation', 'Stars joined by faint lines.'],
  ['sakura', 'Sakura', 'Cherry petals falling through plum dusk.'],
  ['honeycomb', 'Honeycomb', 'A quiet lattice of amber hexagons.'],
  ['rain', 'Rain', 'Streaks of rain on a blue night.'],
  ['themeCanvas', 'Theme Default', "Your theme's own canvas."],
  ['pureBlack', 'Pure OLED Black', 'True black everywhere. Lightest on OLED and battery.'],
  ['silk', 'Silk', 'Soft satin folds in your accent, held still.'],
  ['liquidMetal', 'Liquid Metal', 'A brushed, polished steel surface.'],
  ['liquid', 'Liquid', 'Glossy pools of your accent, flowing into each other.'],
  ['softBlush', 'Soft Blush', 'A soft gradient of peach and rose.'],
  ['softLavender', 'Soft Lavender', 'A soft gradient of lilac and periwinkle.'],
  ['softMint', 'Soft Mint', 'A soft gradient of mint and pale aqua.'],
  ['softSky', 'Soft Sky', 'A soft gradient of pale blue and dawn pink.'],
  ['artworkAdaptive', 'Artwork Adaptive', "A still wash of the playing cover's colours, changing with the song."],
  ['artworkSilk', 'Artwork Silk', "Satin folds in the playing cover's colours, changing with the song."],
  ['artworkLiquid', 'Artwork Liquid', "Glossy pools of the playing cover's colours, changing with the song."],
])
export const SOFT_COLORS: Record<'softBlush' | 'softLavender' | 'softMint' | 'softSky', number[]> = {
  softBlush: [0xffd6c9, 0xfbc4d4, 0xffe9d6],
  softLavender: [0xdcd3ff, 0xc9d4ff, 0xf1ddff],
  softMint: [0xc8f2e0, 0xbfe9f0, 0xe6f9d8],
  softSky: [0xc9e4ff, 0xfad4e4, 0xe1e8ff],
}

// MARK: Progress bar, controls, artwork, mini player

export type ProgressStyle = 'classic' | 'thinLine' | 'wave' | 'spectrum' | 'capsule' | 'dots' | 'segmented' | 'circular' | 'silkCurve'
export const PROGRESS_STYLES: Option<ProgressStyle>[] = opts([
  ['classic', 'Classic Slider', 'The standard track with a round handle.'],
  ['thinLine', 'Thin Line', 'A hairline that thickens while you drag.'],
  ['wave', 'Wave', "A still wave. A decorative shape, not the song's audio."],
  ['spectrum', 'Spectrum', 'Fixed bars. A decorative pattern, not an audio analysis.'],
  ['capsule', 'Capsule', 'A thick, rounded pill that fills as the song plays.'],
  ['dots', 'Dots', 'A row of dots that light up as the song plays.'],
  ['segmented', 'Segmented', 'Ten segments, filled one by one.'],
  ['circular', 'Circular', 'A ring with the time in its middle. Drag around it to seek.'],
  ['silkCurve', 'Silk Curve', 'A gentle curve across the screen.'],
])
export type ProgressTimeLabels = 'elapsedAndRemaining' | 'elapsedAndTotal' | 'hidden'
export const TIME_LABELS: Option<ProgressTimeLabels>[] = opts([
  ['elapsedAndRemaining', 'Elapsed and remaining'], ['elapsedAndTotal', 'Elapsed and total'], ['hidden', 'Hidden'],
])
export type ProgressOptions = {
  style: ProgressStyle
  thickness: number // 2…12
  showsThumb: boolean
  timeLabels: ProgressTimeLabels
  accentHex?: string
}
export const DEFAULT_PROGRESS: ProgressOptions = { style: 'thinLine', thickness: 5, showsThumb: true, timeLabels: 'elapsedAndRemaining' }

export type ControlStyle = 'classic' | 'minimal' | 'circular' | 'glass' | 'softTouch' | 'compact'
export const CONTROL_STYLES: Option<ControlStyle>[] = opts([
  ['classic', 'Classic', 'Bare symbols with a solid play button.'],
  ['minimal', 'Minimal', 'Thin symbols only, no shapes behind them.'],
  ['circular', 'Circular', 'Every key in an outlined circle.'],
  ['glass', 'Glass', 'Every key on a glass disc.'],
  ['softTouch', 'Soft Touch', 'Sculpted keys with soft shadows.'],
  ['compact', 'Compact', 'Smaller keys in a tighter row.'],
])
export type ControlDensity = 'automatic' | 'compact' | 'spacious'
export const CONTROL_DENSITIES: Option<ControlDensity>[] = opts([
  ['automatic', 'Layout default'], ['compact', 'Compact'], ['spacious', 'Spacious'],
])

export type ArtworkPresentation = 'automatic' | 'square' | 'rounded' | 'circular' | 'fullBleed' | 'framed'
export const ARTWORK_SHAPES: Option<ArtworkPresentation>[] = opts([
  ['automatic', 'Layout default'], ['square', 'Square'], ['rounded', 'Rounded'],
  ['circular', 'Circular'], ['fullBleed', 'Full Bleed'], ['framed', 'Framed'],
])
export function artworkIncompatibility(a: ArtworkPresentation, p: PlayerStyle): string | null {
  if (a === 'automatic') return null
  const title = PLAYER_STYLES.find((s) => s.id === p)!.title
  const fixed = FIXED_ARTWORK[p]
  if (fixed) return `${title} is built around ${fixed}, so its artwork shape can't change.`
  if (a === 'fullBleed' && NO_FULL_BLEED.includes(p)) return `${title} sets the artwork smaller than the screen, so it can't go full bleed.`
  return null
}

export type MiniPlayerStyle = 'liquidGlass' | 'capsule' | 'edgeToEdge' | 'artworkTinted'
export const MINI_STYLES: Option<MiniPlayerStyle>[] = opts([
  ['liquidGlass', 'Native Liquid Glass', "The system's glass bar above the tabs."],
  ['capsule', 'Compact Capsule', 'A small floating pill with the cover and play button.'],
  ['edgeToEdge', 'Edge to Edge', 'A full-width bar on a solid surface.'],
  ['artworkTinted', 'Artwork Tinted', "A solid bar in the playing cover's colour."],
])

export type GlassIntensity = 'reduced' | 'standard' | 'rich'
export const GLASS_LEVELS: Option<GlassIntensity>[] = opts([['reduced', 'Reduced'], ['standard', 'Standard'], ['rich', 'Rich']])

// MARK: Experience Packs (14)

export type PackId =
  | 'essential' | 'oled' | 'editorial' | 'cinema' | 'studio' | 'liquid' | 'soft'
  | 'aurora' | 'blush' | 'lavender' | 'coast' | 'nordic' | 'chrome' | 'stage'

export type Pack = {
  id: PackId; title: string; concept: string
  theme: ThemeId; background: AppBackground; home: HomeStyle; player: PlayerStyle
  library: LibraryAppearance; glass: GlassIntensity
}

const pack = (id: PackId, title: string, concept: string, theme: ThemeId, background: AppBackground, home: HomeStyle,
  player: PlayerStyle, library: LibraryAppearance, glass: GlassIntensity): Pack =>
  ({ id, title, concept, theme, background, home, player, library, glass })

export const PACKS: Pack[] = [
  pack('essential', 'Essential', "The plainest, lightest VELORA: your system's colours, solid surfaces, dense lists. Recommended for battery.", 'system', 'themeCanvas', 'compactDaily', 'classic', 'standard', 'reduced'),
  pack('oled', 'OLED', 'True black everywhere, for night listening and OLED screens.', 'oled', 'pureBlack', 'signature', 'essentialOLED', 'index', 'reduced'),
  pack('editorial', 'Editorial', 'Type and whitespace, like a well-set magazine.', 'porcelain', 'themeCanvas', 'editorialStudio', 'typographyFirst', 'index', 'standard'),
  pack('cinema', 'Cinema', 'Artwork large and edge to edge, in warm espresso tones.', 'espresso', 'artworkAdaptive', 'coverStories', 'fullBleed', 'posterWall', 'reduced'),
  pack('studio', 'Studio', 'Precise and technical, for listening closely.', 'carbon', 'liquidMetal', 'modularBento', 'hiFiStudio', 'standard', 'standard'),
  pack('liquid', 'Liquid', 'Glass surfaces on still midnight satin.', 'midnightInk', 'silk', 'coverflow', 'glass', 'liquidGlass', 'rich'),
  pack('soft', 'Soft', 'Calm, light and people-first.', 'softSage', 'themeCanvas', 'artistFirst', 'lyricsFirst', 'mosaicFlow', 'standard'),
  pack('aurora', 'Aurora', 'Northern-light colours in liquid pools, covers on a glass stage.', 'auroraFlow', 'liquid', 'coverflow', 'glass', 'auroraGlass', 'rich'),
  pack('blush', 'Blush', 'Warm peach and rose, soft keys and gentle light.', 'roseQuartz', 'softBlush', 'signature', 'softTouch', 'mosaicFlow', 'standard'),
  pack('lavender', 'Lavender', 'Lilac calm with a turning record.', 'amethyst', 'softLavender', 'nativeElegance', 'vinyl', 'auroraGlass', 'standard'),
  pack('coast', 'Coast', 'Pale sky and sea, tall covers like posters.', 'ocean', 'softSky', 'mosaicFlow', 'portraitCinema', 'posterWall', 'standard'),
  pack('nordic', 'Nordic', 'Cool mint and clean lines, everything close at hand.', 'nordic', 'softMint', 'compactDaily', 'queueFocus', 'index', 'reduced'),
  pack('chrome', 'Chrome', 'Polished steel and glass, covers in orbit.', 'titanium', 'liquidMetal', 'coverflow', 'orbitGlass', 'liquidGlass', 'rich'),
  pack('stage', 'Stage', "Deep crimson and the cover's own colours, like a concert hall.", 'crimson', 'artworkAdaptive', 'cinematic', 'portraitCinema', 'posterWall', 'reduced'),
]
export const RECOMMENDED_PACK: PackId = 'essential'

// MARK: Custom Theme Studio (CustomThemes.swift)

export type ThemeFillKind = 'solid' | 'linear' | 'radial' | 'mesh'
export type ThemeTextContrast = 'automatic' | 'light' | 'dark'
export type ThemeStop = { hex: string; location: number }
export type CustomTheme = {
  id: string; name: string; fill: ThemeFillKind; stops: ThemeStop[]
  angle: number; centerX: number; centerY: number
  accent: string; card: string; surface: string; primaryText: string; secondaryText: string
  glassOpacity: number; borderIntensity: number; cornerRadius: number; contrast: ThemeTextContrast
}
export const STOP_RANGE = [2, 5] as const
export const CORNER_RANGE = [6, 32] as const
export const SCHEMA_VERSION = 1
export const ARCHIVE_KIND = 'velora.appearance'

const tpl = (name: string, fill: ThemeFillKind, stops: [string, number][], accent: string, card: string, surface: string,
  text: string, secondary: string, o: { angle?: number; glass?: number; border?: number; corner?: number } = {}): Omit<CustomTheme, 'id'> => ({
  name, fill, stops: stops.map(([hex, location]) => ({ hex, location })), angle: o.angle ?? 90, centerX: 0.5, centerY: 0.2,
  accent, card, surface, primaryText: text, secondaryText: secondary, glassOpacity: o.glass ?? 0.7,
  borderIntensity: o.border ?? 0.3, cornerRadius: o.corner ?? 18, contrast: 'automatic',
})

/** The eight starter templates. */
export const THEME_TEMPLATES: Omit<CustomTheme, 'id'>[] = [
  tpl('Midnight Aurora', 'mesh', [['#070B1A', 0], ['#123047', 0.35], ['#1E5A5A', 0.6], ['#2A1B4D', 1]], '#7EE8C8', '#131A2B', '#0E1424', '#F2F5FF', '#9AA6C4'),
  tpl('Rose Silk', 'linear', [['#FBEFF1', 0], ['#F3D9DF', 1]], '#A3385A', '#FFFFFF', '#FFF7F8', '#2B1A1F', '#7A5A63', { angle: 120, glass: 0.8, border: 0.2, corner: 22 }),
  tpl('Ocean Depth', 'linear', [['#021826', 0], ['#063A52', 0.6], ['#0B5068', 1]], '#4FD4E8', '#0A2A3A', '#062030', '#EAF8FC', '#8FB9C8'),
  tpl('Champagne', 'radial', [['#FFF8EC', 0], ['#F1E2C6', 1]], '#8A6420', '#FFFDF8', '#FBF3E4', '#2A2214', '#7B6A4C', { glass: 0.85, border: 0.25, corner: 16 }),
  tpl('Obsidian', 'solid', [['#0A0A0B', 0], ['#0A0A0B', 1]], '#E6E6E6', '#151517', '#101012', '#F5F5F5', '#8C8C92', { glass: 0.6, border: 0.4, corner: 12 }),
  tpl('Emerald Mist', 'linear', [['#EAF5EF', 0], ['#D4EBDD', 1]], '#1E6B47', '#FFFFFF', '#F3FAF6', '#11271B', '#557063', { angle: 60, glass: 0.8, border: 0.2, corner: 20 }),
  tpl('Cherry Noir', 'radial', [['#2A0A12', 0], ['#0D0407', 1]], '#FF5A7A', '#1E0A10', '#16070C', '#FFF0F3', '#C08A96'),
  tpl('Arctic Frost', 'linear', [['#F4F8FB', 0], ['#DDE8F0', 1]], '#245C8A', '#FFFFFF', '#F7FAFC', '#0F1D29', '#5A6E7E', { angle: 100, glass: 0.85, border: 0.2, corner: 18 }),
]

export const COUNTS = {
  themes: THEMES.length, home: HOME_STYLES.length, player: PLAYER_STYLES.length, library: LIBRARY_STYLES.length,
  backgrounds: BACKGROUNDS.length, progress: PROGRESS_STYLES.length, controls: CONTROL_STYLES.length,
  artwork: ARTWORK_SHAPES.length, mini: MINI_STYLES.length, packs: PACKS.length, templates: THEME_TEMPLATES.length,
}
