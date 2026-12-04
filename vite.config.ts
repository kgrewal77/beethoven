import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { clientLog } from './server/clientLog.ts'
import { concertsApi } from './server/concertsApi.ts'
import { placesApi } from './server/placesApi.ts'
import { mergeContent } from './src/helpers/merge.ts'
import { noscriptBody, noscriptStyles } from './src/helpers/noscript.ts'
import { DEFAULT_LANGUAGE, seoHead, sitemap, type SeoCopy } from './src/helpers/seo.ts'

// Serves /api/concerts, /api/places and /api/log from the dev and preview servers.
// Credentials stay server-side and are never exposed to the browser.
const apiPlugin = (): Plugin => ({
  name: 'api',
  configureServer: (server) => {
    server.middlewares.use(clientLog())
    server.middlewares.use(placesApi())
    server.middlewares.use(concertsApi())
  },
  configurePreviewServer: (server) => {
    server.middlewares.use(clientLog())
    server.middlewares.use(placesApi())
    server.middlewares.use(concertsApi())
  },
})

// One page per language, all from index.html: English at /, the others at
// /<lang>/ (dist/<lang>/index.html, which the server serves for /<lang>).
// Each gets its own lang, title, search and link-preview tags, and the
// no-JavaScript fallback (the nine symphonies with plain audio players).
const CONTENT = resolve(import.meta.dirname, 'src/content')
const LANGUAGES = readdirSync(CONTENT).sort((a, b) =>
  a === DEFAULT_LANGUAGE ? -1 : b === DEFAULT_LANGUAGE ? 1 : a.localeCompare(b),
)

const readCopy = (lang: string, namespace: string): unknown => {
  const file = join(CONTENT, lang, `${namespace}.json`)
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

/** A language's copy, English filling anything not translated. */
const copyFor = (lang: string): SeoCopy => {
  const english = {
    common: readCopy(DEFAULT_LANGUAGE, 'common'),
    programme: readCopy(DEFAULT_LANGUAGE, 'programme'),
    symphonies: readCopy(DEFAULT_LANGUAGE, 'symphonies'),
  } as SeoCopy
  if (lang === DEFAULT_LANGUAGE) return english
  return {
    common: mergeContent(english.common, readCopy(lang, 'common')),
    programme: mergeContent(english.programme, readCopy(lang, 'programme')),
    symphonies: mergeContent(english.symphonies, readCopy(lang, 'symphonies')),
  }
}

/** index.html for one language. `html` is the English template. */
const localize = (html: string, lang: string, preloads: string) => {
  const copy = copyFor(lang)
  const { dark, light } = copy.common.documentTitle
  return html
    .replace('<html lang="en">', `<html lang="${lang}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${dark}</title>`)
    .replace(`document.title = "Beethoven's Beats"`, `document.title = ${JSON.stringify(light)}`)
    .replace(
      '</head>',
      `${preloads}${seoHead(lang, LANGUAGES, copy)}
    <noscript>${noscriptStyles}</noscript>
  </head>`,
    )
    .replace(
      '<div id="root"></div>',
      `<noscript>${noscriptBody(copy)}</noscript>
    <div id="root"></div>`,
    )
}

// Start fetching what the first screen needs while the app's JavaScript
// loads: the portrait (the right size for the screen) and the headline fonts.
const preloadTags = (files: string[]) => {
  const find = (pattern: RegExp) => files.find((f) => pattern.test(f))
  const tags: string[] = []
  const desktop = find(/beethoven-stieler-(?!mobile)[\w-]+\.avif$/)
  const mobile = find(/beethoven-stieler-mobile-[\w-]+\.avif$/)
  if (mobile) tags.push(`<link rel="preload" as="image" type="image/avif" href="/${mobile}" media="(max-width: 1023px)" fetchpriority="high" />`)
  if (desktop) tags.push(`<link rel="preload" as="image" type="image/avif" href="/${desktop}" media="(min-width: 1024px)" fetchpriority="high" />`)
  for (const font of [/cormorant-garamond-latin-500-normal-[\w-]+\.woff2$/, /inter-latin-400-normal-[\w-]+\.woff2$/]) {
    const file = find(font)
    if (file) tags.push(`<link rel="preload" as="font" type="font/woff2" href="/${file}" crossorigin />`)
  }
  return tags.map((t) => `${t}
    `).join('')
}

const pagesPlugin = (): Plugin => {
  const pages = new Map<string, string>()
  let outDir = 'dist'
  return {
    name: 'language-pages',
    configResolved: (config) => {
      outDir = resolve(config.root, config.build.outDir)
    },
    transformIndexHtml: {
      // After Vite adds the built scripts and styles, so every language's
      // page gets them.
      order: 'post',
      handler: (html, ctx) => {
        const preloads = ctx.bundle ? preloadTags(Object.keys(ctx.bundle)) : ''
        for (const lang of LANGUAGES) pages.set(lang, localize(html, lang, preloads))
        return pages.get(DEFAULT_LANGUAGE)
      },
    },
    closeBundle: () => {
      if (!pages.size || !existsSync(outDir)) return
      for (const [lang, html] of pages) {
        if (lang === DEFAULT_LANGUAGE) continue
        mkdirSync(join(outDir, lang), { recursive: true })
        writeFileSync(join(outDir, lang, 'index.html'), html)
      }
      writeFileSync(join(outDir, 'sitemap.xml'), sitemap(LANGUAGES))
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
