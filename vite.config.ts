import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { clientLog } from './server/clientLog.ts'
import { precompress } from './server/compression.ts'
import { concertsApi } from './server/concertsApi.ts'
import { placesApi } from './server/placesApi.ts'
import { CSP_FILE, inlineScriptHashes, readScriptHashes, securityHeaders } from './server/securityHeaders.ts'
import { visitLog } from './server/visitLog.ts'
import { mergeContent } from './src/helpers/merge.ts'
import { noscriptBody, noscriptStyles } from './src/helpers/noscript.ts'
import { pageBody, type PageCopy } from './src/helpers/prerender.ts'
import { pathFor, type RouteSlugs } from './src/helpers/routes.ts'
import { NARROW_QUERY, WIDE_PORTRAIT_SIZES, WIDE_QUERY } from './src/helpers/breakpoints.ts'
import {
  allPages,
  DEFAULT_LANGUAGE,
  pageMeta,
  seoHead,
  sitemap,
  type SlugsByLanguage,
} from './src/helpers/seo.ts'

// Serves /api/concerts, /api/places, /api/log and /api/visit from the dev and preview servers.
// Credentials stay server-side and are never exposed to the browser.
const apiPlugin = (): Plugin => ({
  name: 'api',
  configureServer: (server) => {
    server.middlewares.use(clientLog())
    server.middlewares.use(visitLog())
    server.middlewares.use(placesApi())
    server.middlewares.use(concertsApi())
  },
  configurePreviewServer: (server) => {
    // Production's security headers, so a preview behaves like the live site.
    const headers = Object.entries(securityHeaders(readScriptHashes(resolve(server.config.root, server.config.build.outDir))))
    server.middlewares.use((_req, res, next) => {
      for (const [name, value] of headers) res.setHeader(name, value)
      next()
    })
    server.middlewares.use(clientLog())
    server.middlewares.use(visitLog())
    server.middlewares.use(placesApi())
    server.middlewares.use(concertsApi())
  },
})

// One HTML file per page per language, all from index.html: /, /symphony/5,
// /de/sinfonie/5 … (dist/<path>/index.html, which the server serves for
// <path>). Each gets its own lang, title, description, canonical and
// language links, and the no-JavaScript fallback (the nine symphonies with
// plain audio players). The app keeps the address in step as you browse.
const CONTENT = resolve(import.meta.dirname, 'src/content')
const LANGUAGES = readdirSync(CONTENT).sort((a, b) =>
  a === DEFAULT_LANGUAGE ? -1 : b === DEFAULT_LANGUAGE ? 1 : a.localeCompare(b),
)

const readCopy = (lang: string, namespace: string): unknown => {
  const file = join(CONTENT, lang, `${namespace}.json`)
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

/** A language's copy, English filling anything not translated. */
const NAMESPACES = ['common', 'concerts', 'programme', 'symphonies'] as const

const copyFor = (lang: string): PageCopy => {
  const english = Object.fromEntries(
    NAMESPACES.map((ns) => [ns, readCopy(DEFAULT_LANGUAGE, ns)]),
  ) as PageCopy
  if (lang === DEFAULT_LANGUAGE) return english
  return Object.fromEntries(
    NAMESPACES.map((ns) => [ns, mergeContent(english[ns], readCopy(lang, ns))]),
  ) as PageCopy
}

const SLUGS: SlugsByLanguage = Object.fromEntries(
  LANGUAGES.map((lang) => [lang, copyFor(lang).common.routes as RouteSlugs]),
)

const escapeHtml = (s: string) =>
  s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

/** The HTML for one page in one language. `html` is the English template. */
const localize = (html: string, lang: string, page: number, preloads: string) => {
  const copy = copyFor(lang)
  const { light } = copy.common.documentTitle
  const { title } = pageMeta(page, copy)
  return html
    .replace('<html lang="en">', `<html lang="${lang}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(`document.title = "Beethoven's Beats"`, `document.title = ${JSON.stringify(light)}`)
    .replace(
      '</head>',
      `${preloads}${seoHead({ lang, page, languages: LANGUAGES, slugs: SLUGS, copy })}
    <noscript>${noscriptStyles}</noscript>
  </head>`,
    )
    // The page's text, for crawlers and before the app starts (which
    // replaces it); then, without JavaScript, the nine symphonies to play.
    .replace(
      '<div id="root"></div>',
      `<div id="root">${pageBody(page, lang, SLUGS[lang], copy)}</div>
    <noscript>${noscriptBody(copy)}</noscript>`,
    )
}

// Start fetching what the first screen needs while the app's JavaScript
// loads: the portrait (the right size for the screen) and the headline fonts.
const preloadTags = (files: string[]) => {
  const find = (pattern: RegExp) => files.find((f) => pattern.test(f))
  const tags: string[] = []
  // Vite's file hashes are 8 characters.
  const desktop = find(/beethoven-stieler-[\w-]{8}\.avif$/)
  const medium = find(/beethoven-stieler-1280-[\w-]{8}\.avif$/)
  const mobile = find(/beethoven-stieler-mobile-[\w-]{8}\.avif$/)
  if (mobile) tags.push(`<link rel="preload" as="image" type="image/avif" href="/${mobile}" media="${NARROW_QUERY}" fetchpriority="high" />`)
  // Same choice of size as the <picture> in IntroSlide.tsx.
  if (desktop && medium) tags.push(`<link rel="preload" as="image" type="image/avif" imagesrcset="/${medium} 1280w, /${desktop} 1920w" imagesizes="${WIDE_PORTRAIT_SIZES}" media="${WIDE_QUERY}" fetchpriority="high" />`)
  for (const font of [/cormorant-garamond-latin-500-normal-[\w-]+\.woff2$/, /inter-latin-400-normal-[\w-]+\.woff2$/]) {
    const file = find(font)
    if (file) tags.push(`<link rel="preload" as="font" type="font/woff2" href="/${file}" crossorigin />`)
  }
  return tags.map((t) => `${t}
    `).join('')
}

const pagesPlugin = (): Plugin => {
  // Output path (e.g. "de/sinfonie/5/index.html") → HTML.
  const pages = new Map<string, string>()
  let outDir = 'dist'
  let building = false
  return {
    name: 'language-pages',
    configResolved: (config) => {
      outDir = resolve(config.root, config.build.outDir)
      building = config.command === 'build'
    },
    transformIndexHtml: {
      // After Vite adds the built scripts and styles, so every language's
      // page gets them.
      order: 'post',
      handler: (html, ctx) => {
        const preloads = ctx.bundle ? preloadTags(Object.keys(ctx.bundle)) : ''
        pages.clear()
        for (const [page, lang] of allPages(LANGUAGES)) {
          const path = pathFor(page, lang, SLUGS[lang]).replace(/^\//, '')
          pages.set(join(path, 'index.html'), localize(html, lang, page, preloads))
        }
        // index.html itself: the English home page (Vite writes this one).
        return pages.get('index.html')
      },
    },
    closeBundle: () => {
      // The dev server also calls closeBundle when it stops, with dev HTML in
      // `pages`: only a real build may write dist/.
      if (!building || !pages.size || !existsSync(outDir)) return
      for (const [file, html] of pages) {
        if (file === 'index.html') continue
        mkdirSync(join(outDir, file, '..'), { recursive: true })
        writeFileSync(join(outDir, file), html)
      }
      writeFileSync(join(outDir, 'sitemap.xml'), sitemap(LANGUAGES, SLUGS))
      // Hashes of every page's inline scripts, for the server's
      // Content-Security-Policy (they differ by language: the title).
      const hashes = new Set([...pages.values()].flatMap(inlineScriptHashes))
      writeFileSync(join(outDir, CSP_FILE), JSON.stringify([...hashes].sort()))
      // Last, once every file is written: .br and .gz copies for the server.
      precompress(outDir)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Pass any ANTHROPIC_* settings from .env.local through to the server-side
  // SDK (federation vars, or a key). Only copy values that are actually set:
  // assigning undefined to process.env stores the string "undefined", which
  // would count as an API key and take priority over identity federation.
  const env = loadEnv(mode, process.cwd(), 'ANTHROPIC_')
  for (const [key, value] of Object.entries(env)) {
    if (value && !process.env[key]) process.env[key] = value
  }

  return {
    plugins: [react(), tailwindcss(), apiPlugin(), pagesPlugin()],
  }
})
