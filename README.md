# Desk Screen

A full-screen dashboard for an old Android tablet: clock, weather, radar, severe-weather alerts,
a Bible verse of the day (NLT) and tech news headlines, styled like a 90s 16-bit JRPG menu with a
pixel-art weather buddy that dresses for the weather.

- **Live page:** https://alvinp09.github.io/desk-screen/
- **Location** comes from the tablet itself (GPS/Wi-Fi, then IP as a fallback) and never leaves the
  browser except to look up the weather. Tap the location name to pin a city instead; that choice is
  saved only on the tablet.
- **Weather:** Open-Meteo · **Alerts:** National Weather Service (US) · **Radar:** RainViewer on an Esri basemap
- **Verse and news** are fetched every 30 minutes by the GitHub Action in
  `.github/workflows/update.yml` and published with GitHub Pages.

## Changing things

- Bible translation (`NLT`, or `KJV`/`WEB` from bible-api.com), news sources, verse list: `config.json`
- Layout and colours: `site/style.css`
- Pixel icons, the weather buddy and its lines: `site/sprites.js`
- Refresh timings, radar zoom, news paging, screensaver delay: top of `site/app.js`
- Screensaver: after 10 minutes without a touch it shows just the clock and weather; tap to wake.
  Add `?idle=5` to the address to use 5 minutes instead.

The page code is ES5 with prefixed flexbox on purpose, so it runs in Android 4.4's browser.

## Tablet setup (Android 4.4)

Android 4.4 doesn't trust the Let's Encrypt root that GitHub Pages and the weather APIs use.
Install `tablet/isrg-root-x1.crt` (and `isrg-root-x2.crt`) under
Settings → Security → Install from device storage.

## Scripture

Verses come from the official [NLT API](https://api.nlt.to/). Without a key it uses Tyndale's shared
`TEST` key, which is fine for this light use; for reliability, register a free key there and add it as
the repository secret `NLT_API_KEY`.

Scripture quotations are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015
by Tyndale House Foundation. Used by permission of Tyndale House Publishers, Carol Stream, Illinois 60188.
All rights reserved.

## Fonts

[Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) and
[VT323](https://fonts.google.com/specimen/VT323), both under the SIL Open Font License
(see `site/fonts/`).
