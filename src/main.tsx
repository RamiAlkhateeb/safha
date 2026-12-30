import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts (no request leaves for Google Fonts). Each file covers a script range, so the browser fetches only
// what the page shows: Plex for the app, Naskh and Amiri for reading, Literata for Latin text in books.
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import '@fontsource/noto-naskh-arabic/400.css'
import '@fontsource/noto-naskh-arabic/700.css'
import '@fontsource/amiri/400.css'
import '@fontsource/amiri/700.css'
import '@fontsource/literata/400.css'
import '@fontsource/literata/600.css'
import '@fontsource/literata/400-italic.css'
import './styles/tokens.css'
import './styles/global.css'
import './styles/reader.css'
import { App } from './app/App'
import { startAuth } from './state/auth'
import { startApp } from './state/pwa'
import { accountsEnabled } from './state/supabase'
import { startSync } from './state/sync'

startApp()
if (accountsEnabled) {
  startSync()
  startAuth()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
