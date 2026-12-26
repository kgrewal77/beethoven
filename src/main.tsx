import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts (bundled by Vite, served from our own origin — no
// requests to Google). Only the weights the site uses.
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/silkscreen/400.css'
import './index.css'
import { language } from './helpers/content.ts'
import { installErrorReporting } from './helpers/errorReporting.ts'
import { installVisits } from './helpers/visits.ts'
import App from './views/App.tsx'
import ErrorBoundary from './views/ErrorBoundary.tsx'
import Ready from './views/Ready.tsx'

// Screen readers and hyphenation follow the language we serve.
document.documentElement.lang = language

installErrorReporting()
installVisits()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <Ready />
  </StrictMode>,
)
