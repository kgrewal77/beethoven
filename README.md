# Beethoven

**Live site: [beethoven.storygrapher.app](https://beethoven.storygrapher.app)**

A concert hall themed like an art gallery. Flip through Beethoven's nine symphonies with each one playing as you go, find a live performance near you, and read the programme notes on the engineer who built it.

## What's on the site

- **Intro:** the Stieler portrait and an offer of background music.
- **Symphonies I–IX:** one page each with key, opus, dates, programme notes (after the [Eastman School of Music](https://www.esm.rochester.edu/beethoven/)) and a historic recording from the Internet Archive. The music crossfades to match the page you're on, and each track remembers where you left it.
- **Encore? (concert finder):** type a city, or use your location, and Claude searches the web for upcoming Beethoven performances nearby. Filter for free or community concerts.
- **Bio:** a résumé set as a concert programme: career "movements" and an orchestra of skills.

## How it's built

| Part           | Tools                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Front end      | React 19, TypeScript, Vite, Tailwind CSS v4                                                                                  |
| Server         | A small Node server (TypeScript run directly) that serves the built site and `/api/concerts`                                 |
| Concert search | City checked first with the free Open-Meteo geocoder (no tokens spent on typos), then the Claude API with web search, a strict tool schema for results, a daily cache and per-visitor rate limits                       |
| Hosting        | Google Cloud Run, deployed by GitHub Actions with keyless (OIDC) auth. See [docs/deploy.md](docs/deploy.md)                            |
| Quality        | Vitest unit tests, oxlint, and an axe accessibility scan of every page, mode and language. CI blocks deploys unless all pass |

```
src/
  views/        React components
    dark/       the gallery: slides, player, concert finder, programme
    light/      light mode: stream and chat
  hooks/        page navigation (swipe, wheel, keyboard) and mode
  helpers/      app logic, each with tests in __tests__/
  content/      all user-facing copy, one folder per language
    en/  de/
  assets/       images (fingerprinted and cached for a year)
server/         production server, concert search API and its tests
scripts/        axe accessibility check
```

**Content:** every visible string lives in `src/content/<language>/*.json`, split by area (common, symphonies, concerts, programme, stream, chat). English defines the shape; another language only needs the keys it translates, and anything missing falls back to English. A test checks every language matches English's shape.

**Addresses:** every page has its own URL, in each language (`/symphony/5`, `/concerts`, `/bio`; `/de/sinfonie/5`, `/de/konzerte`, `/de/vita`). The build writes one HTML file per address with its own title, description, canonical and language links, plus a sitemap, and a plain styled version of the page's text so crawlers that don't run JavaScript can read it (the app replaces it on start). The address bar follows the deck as you browse.

**Music:** the player streams from the Internet Archive, crossfades between tracks as you change page, and saves each track's position and volume in your browser. It also feeds your phone's lock screen and media controls.

## Running it

```sh
npm install
npm run dev       # dev server, with the concert API
npm test          # unit tests
npm run lint
npm run build
npm run a11y      # axe scan of the built site (first run: npx playwright install chromium)
```

Concert search needs Claude API credentials in `.env.local` (see [docs/deploy.md](docs/deploy.md)). The rest of the site works without them.

## Easter eggs

Some things to try:

- **Sprechen Sie Deutsch?** The site speaks the language your browser asks for, and there's a shortcut in the URL for one of them. The composer's own language seemed the obvious first pick.
- **The button in the top corner** isn't just a theme switch. Flip it and the hall gives way to something more… lo-fi.
- **Say hi in chat.** The regulars are friendly, but if you talk over everyone they'll notice. Try talking a lot.
- **Watch your browser tab** while the music plays.
- **Lock your phone** with a symphony playing.
- **Wander off and come back.** Each symphony picks up where you left it, and the intro, concert finder and bio share one recording of a very famous finale.
- **Keyboard people:** arrows, Page Up/Down, Space, Home and End all work.
- **Same crowd every time?** Chat is random, but add `?seed=` and any number to the URL and you'll get the same viewers again.
