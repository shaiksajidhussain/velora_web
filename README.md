# VELORA website

An interactive, local-only site for VELORA: a live phone (iOS and Android) with every appearance option the apps have, a Theme Studio and the Experience Packs. Not deployed.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build to dist/
npx vite preview   # serve dist/
npm test           # engine tests (checks option lists against ../Velora and ../VELORA-Android)
npm run check      # drives the site in Chrome and checks every control (needs `vite preview` on :4317)
```

- `src/engine/`: option lists ported from the native apps, appearance store, the `velora.appearance` v1 file format, backgrounds, the simulated player.
- `src/phone/`: the phone: screens, 20 Home layouts, 13 Now Playing layouts, parts.
- `src/site/`: pages (Overview, Playground, Theme Studio, Packs) and the gallery previews.

All releases, artists, lyrics and artwork are made up; audio is synthesised in the browser. Based on [BitChord](https://github.com/kushagrasinghx/BitChord) by Kushagra Singh, GPL-3.0.
