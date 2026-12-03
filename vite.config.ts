import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { clientLog } from './server/clientLog.ts'
import { concertsApi } from './server/concertsApi.ts'

// Serves /api/concerts and /api/log from the dev and preview servers.
// Credentials stay server-side and are never exposed to the browser.
const apiPlugin = (): Plugin => ({
  name: 'api',
  configureServer: (server) => {
    server.middlewares.use(clientLog())
    server.middlewares.use(concertsApi())
  },
  configurePreviewServer: (server) => {
    server.middlewares.use(clientLog())
    server.middlewares.use(concertsApi())
  },
})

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
    plugins: [react(), tailwindcss(), apiPlugin()],
  }
})
