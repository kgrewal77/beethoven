# Architecture playbook

The generic architecture of this project, written so it can be copied into a
new repo and rebuilt there. It leaves out what's specific to this site (the
symphonies, the concert finder, the light-mode stream) and covers the parts
any small React site can reuse.

Each section says **what** the piece is and **why** it's built that way. It
also gives **how to seed it** in a new repo. Names in `<angle brackets>` are
placeholders.

Keep this file up to date when a new reusable piece lands.

---

## 1. Stack

| Part | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript (strict) | |
| Build / dev server | Vite | Fast; plugins hook into the dev server, the preview server and the build |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + CSS modules | Utilities for most UI; modules for large, stateful, or animation-heavy components |
| Lint | oxlint | Fast; covers the React hooks rules |
| Unit tests | Vitest (Node environment, no DOM) | Logic lives in plain helpers, so tests don't need a browser |
| Accessibility | axe-core + Playwright scan of the built site | Runs in CI and blocks deploys |
| Server | Plain Node `http` server, TypeScript run directly (type stripping) | No framework and no build step for the server |
| Fonts | `@fontsource/*`, self-hosted | No third-party font requests; files are fingerprinted |
| Hosting | Docker → Google Cloud Run | Scales to zero, and the free tier covers a portfolio site |
| CI/CD | GitHub Actions; deploys use keyless OIDC sign-in | No stored secrets |

Runtime dependencies stay minimal: React, Tailwind and fonts, plus whatever
API SDK the server needs.

### Scripts (`package.json`)

```json
"scripts": {
  "dev": "vite",
  "dev:host": "vite --host",
  "build": "tsc -b && vite build",
  "lint": "oxlint",
  "test": "vitest run",
  "preview": "vite preview",
  "start": "node --experimental-strip-types server/index.ts",
  "a11y": "node scripts/axe.mjs"
}
```

Before every commit, run lint, test, build, then a11y. CI runs the same four.

---

## 2. Folder structure

```
index.html              HTML shell: pre-paint script, loading spinner, #root
src/
  main.tsx              entry: fonts, global CSS, error reporting, render
  index.css             Tailwind import, @theme design tokens and breakpoints, global CSS
  vite-env.d.ts         /// <reference types="vite/client" />
  views/                React components (one folder per area or theme)
    App.tsx
    ErrorBoundary.tsx
    Ready.tsx           drops the loading spinner after the first render
    Spinner.tsx         spinner for lazy chunks
  hooks/                React hooks (useScreenSize, useMode, …)
  helpers/              plain logic, no React; tests in helpers/__tests__/
  content/<lang>/*.json all user-facing copy, one folder per language
  assets/               images (imported, so Vite fingerprints them)
server/                 production server + API middlewares; tests in server/__tests__/
scripts/axe.mjs         accessibility scan
public/                 copied as-is: favicon.svg, og-image.jpg, robots.txt
docs/                   deploy guide, design notes, this playbook
.github/workflows/      CI + deploy
```

Conventions:
- **Helpers are plain data and functions**, with no browser-only imports where
  possible. That lets `vite.config.ts` (in Node) import them at build time: the
  routes, SEO tags, pre-rendered text and breakpoints all come from the same
  code the app uses.
- **Helpers that do need the DOM go in their own file.** For example,
  `breakpoints.ts` holds the constants and has no DOM; `screenSize.ts` holds
  the `window` code. Otherwise the Node TypeScript project can't import the
  constants.
- Tests sit next to the code in `__tests__/`. A test that needs Node APIs such
  as `fs` goes under `server/__tests__/`, because only the Node TypeScript
  project has Node types.

### TypeScript: two projects

`tsconfig.json` only references two projects:
- **`tsconfig.app.json`** covers `src/`: DOM libs, `moduleResolution: bundler`,
  `allowImportingTsExtensions`, `verbatimModuleSyntax`, `erasableSyntaxOnly`
  (so code also runs under Node type stripping), `noUnusedLocals`, and
  `noUncheckedSideEffectImports`.
- **`tsconfig.node.json`** covers `vite.config.ts`, `vitest.config.ts` and
  `server/`: `lib: ES2023`, `types: ["node"]`, and no DOM.

Imports use explicit `.ts`/`.tsx` extensions everywhere, so the same files run
in Vite and in plain Node.

### Vitest config (separate from Vite)

`vitest.config.ts` stands alone, so tests don't load the dev-server plugins
or the `.env.local` credentials:

```ts
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.ts"],
    environment: "node",
    restoreMocks: true,
    unstubGlobals: true,
  },
});
```

Vitest returns an empty string for `?raw` CSS imports, so to test CSS
contents, read the file with `fs` (and see the test location rule above).

### oxlint

```json
{ "plugins": ["react", "oxc"],
  "rules": { "react/rules-of-hooks": "error",
             "react/only-export-components": ["warn", { "allowConstantExport": true }] } }
```

`only-export-components` is the reason components such as `Ready` live in
their own file rather than in `main.tsx`.

---

## 3. Styling: Tailwind + CSS modules + shared breakpoints

### Design tokens

All tokens live in one `@theme` block in `src/index.css`: colours, fonts,
breakpoints. Tailwind generates utilities from them (`text-gold`, `font-serif`,
`md:`).

```css
@import "tailwindcss";

@theme {
  --color-ink: #0f0e0c;
  --color-parchment: #ece4d4;
  --font-serif: "Cormorant Garamond", Georgia, serif;

  /* Screen sizes, shared with JS (src/helpers/breakpoints.ts; a test keeps
     them in step). Phone < md <= tablet < lg <= desktop. xs: narrow phones. */
  --breakpoint-xs: 30rem;
  --breakpoint-md: 48rem;
  --breakpoint-lg: 64rem;
}
```

### When to use a CSS module

Use Tailwind classes by default. Use a `*.module.css` file when a component has
many states, keyframes, or long selector chains that would make class strings
unreadable. Modules pull in the theme with `@reference` and use the **same
breakpoints** through `@variant`, never hard-coded pixel widths:

```css
@reference "../../index.css";   /* theme only; emits no CSS */

.toast { bottom: 5.75rem; }

@variant max-md {                /* phones: width < 48rem */
  .toast { bottom: 8.5rem; }
}
```

The build compiles `@variant max-md` to
`@media not all and (width >= 48rem)`. Check the built CSS once after setup.

VS Code's built-in CSS checker flags `@theme`, `@reference` and `@variant` as
unknown. Add `"css.lint.unknownAtRules": "ignore"` to `.vscode/settings.json`,
or install the Tailwind CSS IntelliSense extension.

### Breakpoints in JS

There is one source for JS, `src/helpers/breakpoints.ts`, with no DOM so
`vite.config.ts` can import it:

```ts
export const BREAKPOINTS = { xs: 30, md: 48, lg: 64 } as const; // rem
export const PHONE_QUERY  = `(width < ${BREAKPOINTS.xs}rem)`;
export const TABLET_QUERY = `(width >= ${BREAKPOINTS.md}rem)`;
export const WIDE_QUERY   = `(width >= ${BREAKPOINTS.lg}rem)`;
export const NARROW_QUERY = `(width < ${BREAKPOINTS.lg}rem)`;
// Desktop = wide AND a mouse/trackpad. A wide touch screen (iPad landscape) is a tablet.
export const DESKTOP_QUERY = `${WIDE_QUERY} and (pointer: fine)`;
```

- `src/helpers/screenSize.ts` has `getScreenSize(): "mobile" | "tablet" | "desktop"`,
  using `matchMedia`.
- `src/hooks/useScreenSize.ts` is a `useSyncExternalStore` hook that subscribes
  to both queries' `change` events, so components re-render on resize and on
  input changes.
- `src/hooks/useMediaQuery.ts` is the same pattern for a single query
  (`useMediaQuery(PHONE_QUERY)`), for components that switch on one width.
- A test (`server/__tests__/breakpoints.test.ts`) reads `index.css` with `fs`
  and checks that its `--breakpoint-*` values equal `BREAKPOINTS`.
- Media queries in HTML (`<source media>`, `<link rel=preload media>`) use the
  same constants. Image choice goes by width alone (`NARROW_QUERY` and
  `WIDE_QUERY`); layout decisions use `getScreenSize`.

**Rule:** decide layout in CSS where possible. Use JS only when behaviour
differs (a bottom sheet vs. a centred panel, different components), and then only
through `getScreenSize` or `useScreenSize`.

### Themes / modes without a flash

- The mode is stored in `localStorage` and applied as
  `<html data-mode="light">` by an inline script in `index.html` **before
  first paint**. CSS keys off `html[data-mode=…]`.
- `useMode` reads the starting value back from the `data-mode` attribute (not
  from storage), then keeps the attribute, `localStorage` and
  `<meta name="color-scheme">` in step.
- `color-scheme` is set per mode (`"dark"` / `"only light"`), so phone
  browsers' automatic dark mode doesn't repaint the light theme.
- Every `localStorage` access goes in a `try`, because storage can be blocked.

### Motion

Every animation has a `prefers-reduced-motion: reduce` fallback: either no
animation or a slower one. The axe scan runs with reduced motion on.

---

## 4. Content and internationalisation (no i18n library)

- All visible text lives in `src/content/<lang>/<namespace>.json`, split by
  area (`common`, `<feature>`, …).
- **English is the reference.** Its JSON is imported statically, so it defines
  the TypeScript types. Other languages are loaded with
  `import.meta.glob("../content/*/*.json", { eager: true })` and merged over
  English (`mergeContent`). A missing key falls back to English.
- A test checks that every language has the same shape as English: no extra
  keys and no type mismatches.
- **Language choice, once per page load:** a URL prefix first (`/de/…`), then
  `navigator.languages` (exact tag, then base language), then the default.
  `document.documentElement.lang` is set to match.
- `format(template, vars)` fills `{name}` placeholders.
  `formatParts(template, vars)` returns pieces, so a translated sentence can
  contain React elements (links) wherever that language puts them.
- Accessible labels, `alt` text and screen-reader-only strings also live in the
  content files.
- URL path words are content too (`common.routes`), so each language gets
  translated URLs.

To add a language, add a folder with whichever namespace files you have
translated.

---

## 5. Routing and URLs (no router library)

- Each page has a numeric index. `helpers/routes.ts` (plain code, usable at
  build time) maps page ↔ path per language:
  `/`, `/<slug>/<n>`, `/<lang>/<translated-slug>/<n>`. The default language
  has no prefix.
- On start, the app reads `location.pathname` to pick its first page. As the
  visitor moves through pages, `history.replaceState` keeps the address and
  `document.title` in step, without adding Back-button entries.
- In-app links are real `<a href>` elements (so crawlers and middle-click
  work), with an `onClick` that calls `goTo(page)`. See the `pageLink` helper.
- The server returns the app with a **404** for unknown paths, so a mistyped
  link isn't a dead end but search engines don't index copies of `/`.

---

## 6. SEO

All of it is generated at build time by a Vite plugin in `vite.config.ts`,
from the same helpers the app uses.

1. **One HTML file per page per language.** In the plugin's
   `transformIndexHtml` (with `order: 'post'`, so it runs after Vite has added
   the scripts and styles), the plugin renders a variant of `index.html` for
   every `[page, lang]` pair. `closeBundle` then writes them to
   `dist/<path>/index.html`. The server serves `<path>/index.html` for
   `<path>`.
   **Watch out:** the dev server also calls `closeBundle` when it stops, with
   dev HTML (the `/@react-refresh` script) in the plugin's state. Record
   `config.command === 'build'` in `configResolved` and do nothing in
   `closeBundle` otherwise, or stopping `npm run dev` overwrites the built
   pages.
2. **Each file gets its own `<head>`** (`helpers/seo.ts → seoHead`):
   - `lang`, `<title>`, meta description (summarised to about 160 characters),
     author, `theme-color`
   - `canonical`, `hreflang` alternates for every language, plus `x-default`
   - Open Graph and Twitter card tags (a 1200×630 `public/og-image.jpg`), with
     `og:locale` and its alternates
   - JSON-LD structured data, with `<` escaped as `<` inside the
     `<script>`
3. **Pre-rendered body text.** `helpers/prerender.ts` writes a plain, styled
   (Tailwind classes) version of each page's text and links into `#root`. This
   is for crawlers that don't run JavaScript (Bing, DuckDuckGo, AI crawlers).
   React replaces it on start.
4. **A `<noscript>` fallback** (`helpers/noscript.ts`) gives a usable
   no-JavaScript page, with its own styles in a `<noscript>` in `<head>`.
5. **`sitemap.xml`** lists every page in every language, with `xhtml:link`
   alternates. `public/robots.txt` allows everything except `/api/` and points
   to the sitemap.
6. Every value that goes into HTML is escaped (`helpers/html.ts`).

Tests cover `seo`, `prerender`, `noscript` and `routes`.

---

## 7. Loading and performance

### Loading spinner instead of a flash of pre-rendered text

The pre-rendered text (§6.3) would otherwise show and then be replaced. In
`index.html`:

```html
<style>
  html[data-loading] #root { visibility: hidden; }
  html[data-loading] body::after { /* centred CSS-only spinner; reduced-motion = slower */ }
</style>
<script>
  document.documentElement.dataset.loading = "";
  // Fail-safe: if the app never starts, show the pre-rendered text.
  setTimeout(() => delete document.documentElement.dataset.loading, 10000);
</script>
```

`<Ready />`, rendered next to `<App />` (outside the `ErrorBoundary`, so it
runs even if the app throws), removes the attribute in a `useLayoutEffect`,
before the first paint. Crawlers that don't run JavaScript never set the
attribute, so they still see the text. With JavaScript off, the noscript page
shows as usual.

### Code splitting

- `React.lazy` handles anything off the first screen: a second theme, pages
  further along, heavy widgets. Each gets a `<Suspense fallback={<Spinner/>}>`
  in the same style as the boot spinner.
- **Prefetch when idle:** `helpers/idle.ts → afterLoadIdle(fn)` waits for
  `load`, then `requestIdleCallback` (with a `setTimeout` fallback), and
  returns a cancel function. It's used to prefetch likely-next chunks:
  `useEffect(() => afterLoadIdle(() => void import("./X.tsx")), [])`.
- React itself is most of the bundle (about 60 KB gzipped). The remaining big
  option is Preact via `preact/compat`.

### Images

- Images are imported from `src/assets/` (never `public/`), so they're
  fingerprinted and cached for a year.
- Each image comes as AVIF plus a JPEG fallback, at several widths, in a
  `<picture>`:
  - a phone or tablet copy (about 900px), chosen by `media={NARROW_QUERY}`
  - desktop copies via `srcSet="<1280> 1280w, <1920> 1920w"` and an accurate
    `sizes` value (shared constant, e.g. `"(pointer: fine) 78vw, 100vw"`)
- The **preload tags must make the same choice as the `<picture>`.** The
  build plugin finds the hashed file names in the bundle and writes
  `<link rel="preload" as="image" imagesrcset imagesizes media fetchpriority="high">`,
  using the same constants.
- When re-encoding, lowering AVIF quality on an already-compressed image
  barely helps. Smaller dimensions do. (`sharp` installed in a temporary folder
  is enough; it doesn't need to be a project dependency.)
- The first-screen image gets `fetchPriority="high"`.

### Fonts

Fonts are self-hosted with `@fontsource/<family>/<weight>.css`, importing only
the weights used. The build plugin preloads the Latin `woff2` files of the
headline and body fonts.

### Media (audio and video)

- `<audio preload="none">` means nothing downloads during page load. After
  `afterLoadIdle`, switch to `preload = "metadata"` and call `load()` so the
  duration fills in. Save `currentTime` first and restore it afterwards,
  because `load()` resets it. Pressing play earlier loads the file anyway.
- Range-capable hosts (such as archive.org) already stream progressively. A
  custom chunked (MediaSource) player only saves data; it doesn't make
  playback start sooner.

### Caching (production server)

- `/assets/*` (fingerprinted): `Cache-Control: public, max-age=31536000, immutable`.
- Everything else: `public, max-age=300`.

### Compression (pre-compressed at build time)

Cloud Run doesn't compress responses, and Node's `http` server doesn't
either. So `server/compression.ts` does it at build time instead:

- `precompress(dist)` runs last in the build plugin's `closeBundle`. It
  writes `.br` (Brotli at maximum quality) and `.gz` (level 9) copies of
  every text file (`.html .js .css .svg .xml .json .txt`) of 1 KB or more,
  keeping a copy only when it's smaller. The slowest, smallest settings cost
  nothing per request.
- `acceptedEncodings(header)` parses `Accept-Encoding` (handling `q=0` and
  `*`) and returns the encodings to try, best first: `br`, then `gzip`. For
  compressible types, the server sends the first copy that exists and sets
  `Content-Encoding`, `Vary: Accept-Encoding` and `Content-Length`. Browsers
  that accept neither get the plain file.
- Result here: the main JS file goes from 292 KB to 81 KB with Brotli.

---

## 8. Production server (`server/index.ts`)

- Built on `node:http` with no framework, running TypeScript directly with
  Node type stripping (Node 24).
- Serves `dist/`, guarding against path traversal (`normalize` plus a
  "starts with `DIST + sep`" check). A directory resolves to its `index.html`.
  An unknown path gets `index.html` with a 404. Only GET and HEAD are allowed.
  Text files go out pre-compressed (§7).
- **Security headers on every response** (`server/securityHeaders.ts`; see
  §8a).
- **API endpoints are connect-style middlewares**
  `(req, res, next) => …`, chained in front of the static handler. The **same
  middlewares** are mounted on Vite's dev and preview servers through a small
  plugin, so `npm run dev` gets the real API:

  ```ts
  const apiPlugin = (): Plugin => ({
    name: "api",
    configureServer: (s) => { s.middlewares.use(myApi()); },
    configurePreviewServer: (s) => { s.middlewares.use(myApi()); },
  });
  ```
- Shared helpers in `server/http.ts`:
  - `send(res, status, body)`
  - `readBody(req, maxBytes)`, which throws `BodyTooLargeError` past the limit
  - `hourlyLimit(max)`, a per-key sliding-window rate limit
  - `clientIp(req)`, which trusts `X-Forwarded-For` only behind Cloud Run
    (`K_SERVICE` set)
- Expensive upstream calls (such as an LLM API) get the following:
  - validate cheap inputs first (for example, geocode a city before spending
    tokens)
  - an in-memory cache with a TTL (which works because Cloud Run runs a
    single instance)
  - a per-IP hourly limit, answering `429` with a JSON `{ code, error }`
  - strict output schemas
- Runs `server.close()` on `SIGTERM`.

---

## 8a. Security headers

`securityHeaders(scriptHashes)` returns the full set. The production server
sets it on every response, and so do `vite preview` and the a11y scan's
preview server, so local runs and the scan behave like production:

- **Content-Security-Policy**, one directive per resource type:
  - `default-src 'self'`
  - `script-src 'self' 'report-sample' <script origins> <inline-script hashes>`.
    Never `unsafe-inline` for scripts.
  - `style-src 'self' 'unsafe-inline'`, because React style props and small
    inline `<style>` blocks are low-risk
  - `img-src 'self' data: blob: …` and `font-src 'self' data:` (Vite inlines
    small font files into the CSS as `data:` URLs)
  - `media-src`, `frame-src` and `connect-src`, each listing only the outside
    origins actually used
  - `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`,
    `frame-ancestors 'none'`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains`. Browsers
  ignore it over plain http, so it's safe locally.
- `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`, not `no-referrer`,
  because YouTube embeds need the origin
- `Permissions-Policy` turns off everything unused (camera, microphone,
  payment, usb) and limits geolocation to `self` if it's used
- `Cross-Origin-Opener-Policy: same-origin`

**Inline scripts are allowed by hash.** The build plugin runs
`inlineScriptHashes(html)` over every generated page and writes the union to
`dist/csp.json`, which the server reads at startup. Pages differ by language,
so there's one hash per variant. Two traps:
- Hash after converting CRLF and lone CR to LF, as the browser's HTML parser
  does. A Windows checkout has CRLF, so a raw hash won't match.
- Skip `<script src>` and data blocks (`type="application/ld+json"`): they
  aren't inline code.

**The a11y scan catches policy breakage.** An init script listens for
`securitypolicyviolation` in the top frame only (not third-party iframes) and
logs the blocked URI, directive, source location and sample. Each one counts
as a page error and fails CI. Taking an inventory of outside origins first
(grep `src/` for `https://` URLs) plus anything generated in the
browser (`data:`, `blob:`) gets the policy nearly right the first time. The
scan finds the rest.

---

## 9. Error reporting (no third-party service)

- **Browser:** `helpers/errorReporting.ts` installs `error` and
  `unhandledrejection` listeners. The `ErrorBoundary` reports render errors
  with the component stack. Reports are de-duplicated and capped at 5 per
  page load, then sent with `sendBeacon` or `fetch` to `POST /api/log`. Only
  the path is sent, never the query string.
- **Server:** `server/clientLog.ts` limits the body to 8 KB and reports to 30
  per IP per hour. It validates and trims each field, then writes the report
  to stdout, which is Cloud Logging in production. It stores no IP and no
  cookies.

## 9a. Feature flags (no third-party service)

`src/helpers/flags.ts` lets a change ship switched off, be tried on the live
site, then be turned on for everyone. Flags are listed in `DEFAULTS` (off =
current behaviour) and checked with `flag("name")`. Each resolves once per
page load, first match wins:

1. **The address:** `?flags=name` turns it on, `?flags=-name` off, several
   comma-separated. Saved in `localStorage`, so it survives navigation and
   reloads, until `?flags=reset`.
2. **The build:** `VITE_FLAGS="name,-other"` (same format), from the `FLAGS`
   repository variable. The workflow passes it to the CI build and, as a
   Docker build argument, to the image's build. Turns a flag on for
   everyone without a code change (a redeploy).
3. **`DEFAULTS`.**

The resolution is a pure function (`resolveFlags`) with tests. Remove a flag
and its old code path once the change is permanent. No hosted flag service:
no extra request, dependency or privacy note.

## 9b. Visit counts (no third-party service)

- **Browser:** `helpers/visits.ts` sends the landing (with the `?ref=` tag and
  the referring host), each page stopped at for 2 s, and GitHub/LinkedIn
  clicks to `POST /api/visit`. A random id, kept only in memory, ties one
  visit's events together. The tag is then removed from the address.
- **Server:** `server/visitLog.ts` validates each field, skips bots and writes
  one `INFO` line per event. It stores no IP, browser details or cookies.
- Reading the results: `docs/deploy.md`. If you change what's collected,
  update the privacy notes in `content/*/concerts.json`.

---

## 10. Accessibility

- `scripts/axe.mjs` (run as `node --experimental-strip-types`, so it can
  import the `.ts` security headers) starts `vite preview` on a random port
  with the production headers and opens
  Chromium through Playwright. It visits every page in **every language ×
  every mode × desktop and phone viewports**, with reduced motion on, and runs
  axe with the `wcag2a/aa`, `wcag21a/aa`, `wcag22aa` and `best-practice` tags.
  It de-duplicates violations, also collects page errors and CSP violations
  (§8a), and exits 1 if there are any. Third-party iframes are excluded.
- Inactive pages get `aria-hidden` and `inert`.
- There's one `<h1>` (the site title), with `<h2>` for each page.
- Status regions use `role="status"`, and spinners have a translated
  screen-reader-only label.

---

## 11. CI/CD

### GitHub Actions (`.github/workflows/deploy.yml`)

```yaml
on:
  push: { branches: [main] }
  pull_request:
  workflow_dispatch:          # "Run workflow" button; deploys only on main

jobs:
  check:                      # every push and PR
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build
      - run: npx playwright install --with-deps chromium
      - run: npm run a11y

  deploy:
    needs: check
    if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
    permissions: { contents: read, id-token: write }   # OIDC
    env:
      IMAGE: ${{ vars.GCP_REGION }}-docker.pkg.dev/${{ vars.GCP_PROJECT_ID }}/<repo>/<service>:${{ github.sha }}
    steps:
      - uses: actions/checkout@v7
      - uses: google-github-actions/auth@v3
        with:
          workload_identity_provider: ${{ vars.GCP_WORKLOAD_IDENTITY_PROVIDER }}
          service_account: ${{ vars.GCP_DEPLOYER_SA }}
      - uses: google-github-actions/setup-gcloud@v3
      - run: |
          gcloud auth configure-docker ${{ vars.GCP_REGION }}-docker.pkg.dev --quiet
          docker build -t "$IMAGE" . && docker push "$IMAGE"
      - run: |
          gcloud run deploy <service> --image "$IMAGE" --region ${{ vars.GCP_REGION }} \
            --service-account ${{ vars.GCP_RUNTIME_SA }} --allow-unauthenticated \
            --max-instances 1 --memory 512Mi --timeout 120 \
            --set-env-vars "<NON_SECRET_VARS>"
```

- **No stored secrets.** GitHub's OIDC token is exchanged for short-lived
  Google credentials (workload identity federation). Every value is a
  repository *variable*.
- **Two service accounts:** a *deployer* (used by CI) and a *runtime* account
  (the identity Cloud Run runs as).
- `--max-instances 1` keeps the in-memory caches and rate limits accurate, and
  caps what a traffic spike can cost.
- **Artifact Registry cleanup policy:** keep the latest 10 images. Run it with
  `--dry-run` first.
- Full step-by-step setup is in `docs/deploy.md`. Copy it and swap the names.

### Docker (multi-stage)

```dockerfile
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "server/index.ts"]
```

`.dockerignore` excludes `node_modules`, `dist`, `.git`, `.github`,
`*.local`, `.env*`, `*.tsbuildinfo`, `Dockerfile`, `.dockerignore` and
`**/__tests__`.

### Secrets for server-side APIs

- **Local:** the SDK's own login (for example `ant auth login`) or
  `.env.local` (gitignored). `vite.config.ts` copies only the set,
  prefix-matching variables (`loadEnv(mode, cwd, "<PREFIX>_")`) into
  `process.env` for the dev server, and never copies undefined values.
- **Production:** keyless. On Cloud Run, the runtime service account's Google
  ID token (from the metadata server) is exchanged through the API provider's
  workload identity federation. `.env.example` documents the credential lookup
  order.

### `.gitignore` extras

`.vscode/*` with `!.vscode/extensions.json`, `*.local`, `.env*`, `dist`, and
`*.tsbuildinfo`.

---

## 12. Seeding a new repo: checklist

1. `npm create vite@latest` (React + TS). Add `tailwindcss`,
   `@tailwindcss/vite`, `@fontsource/*`, oxlint, vitest, playwright and
   `@axe-core/playwright`. Set up the scripts from §1.
2. Set up the TypeScript projects (§2), `vitest.config.ts` and `.oxlintrc.json`.
3. Create the folders from §2: `views/`, `hooks/`, `helpers/__tests__/`,
   `content/en/`, `assets/`, `server/__tests__/`, `scripts/`, `public/`,
   `docs/`.
4. Write `index.css` with the `@theme` tokens and breakpoints. Add
   `helpers/breakpoints.ts`, `helpers/screenSize.ts`, `hooks/useScreenSize.ts`
   and the breakpoint sync test.
5. Write `index.html` with the pre-paint mode script, loading spinner and
   fail-safe. Add `main.tsx` with fonts, the `ErrorBoundary`, `<Ready/>` and
   error reporting. Add `Spinner.tsx` and `helpers/idle.ts`.
6. Add the content system (`helpers/content.ts`, `merge.ts`, the shape test)
   and `content/en/common.json` with `siteTitle`, `routes`, `meta` and
   `loading`. Add `helpers/flags.ts` and its test (§9a), with no flags.
7. Add the routes helper, the SEO helpers (`seo.ts`, `prerender.ts`,
   `noscript.ts`, `html.ts`), `site.ts` (`SITE_URL` and author), and the
   build plugin in `vite.config.ts` (per-page HTML, preloads, sitemap).
   Add `public/robots.txt`, `favicon.svg` and `og-image.jpg` (1200×630).
8. Add the server: `server/index.ts`, `server/http.ts`,
   `server/clientLog.ts`, `server/compression.ts` and
   `server/securityHeaders.ts`, plus the dev/preview API plugin. Wire
   `csp.json` and `precompress` into the end of `closeBundle` (build only).
9. Add `scripts/axe.mjs`, with `PAGE_COUNT` and the modes adjusted.
10. Add the `Dockerfile`, `.dockerignore` and `.env.example`, the workflow,
    and `docs/deploy.md`. Do the cloud setup in that file, then push to
    `main`.
