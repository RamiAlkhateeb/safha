// Safha as an installed app that works offline. vite.config.ts writes the manifest and the service worker that keeps the
// app's files on the phone; this registers the worker, tells the library when a new version is waiting, and whether
// the app can be installed from a button (Chrome, Edge) or only from the share sheet (iPhone, iPad).
import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { toastAction } from './toast'

/** Chrome's install prompt, kept from its beforeinstallprompt event (not in TypeScript's DOM types) */
interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** How the app can be installed here: from our button, from the share sheet, or not (already installed, or no way) */
export type Install = 'button' | 'share' | null

const HOUR = 60 * 60 * 1000

let update: ((reload?: boolean) => Promise<void>) | undefined
let updateReady = false
let updateOffered = false
let installPrompt: InstallPrompt | null = null

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
// iPadOS presents itself as a Mac, one with a touch screen
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** Once, from main.tsx, before the first render (the install prompt can come early) */
export function startApp() {
  addEventListener('beforeinstallprompt', (e) => {
    // the library offers it (InstallHint) once there is something to keep, instead of Chrome's bar on the first visit
    e.preventDefault()
    installPrompt = e as InstallPrompt
    emit()
  })
  addEventListener('appinstalled', () => {
    installPrompt = null
    emit()
  })

  update = registerSW({
    onNeedRefresh() {
      updateReady = true
      emit()
    },
    // An installed app is seldom closed, and the browser looks for a new version only when a page opens: look again
    // when the app comes back to the screen, at most once an hour
    onRegisteredSW(_url, registration) {
      if (!registration) return
      let looked = Date.now()
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - looked < HOUR) return
        looked = Date.now()
        registration.update().catch(() => {})
      })
    },
  })
}

/** Whether a new version is downloaded and waiting */
export const useUpdateReady = () => useSyncExternalStore(subscribe, () => updateReady)

/**
 * Offers the waiting version once per visit, from the library (never over a page being read). If it is not taken, it
 * comes on its own the next time the app is opened.
 */
export function offerUpdate() {
  if (!updateReady || updateOffered) return
  updateOffered = true
  // the new worker takes over and the page reloads with the new version; the reading position is already saved
  toastAction('نسخة جديدة من صفحة جاهزة', 'حدّث', () => void update?.(true), 12000)
}

export const useInstall = (): Install =>
  useSyncExternalStore(subscribe, () => (installPrompt ? 'button' : apple() && !standalone() ? 'share' : null))

/** Chrome's own install dialog; the offer goes away whatever the answer, as Chrome allows the prompt only once */
export async function install() {
  const prompt = installPrompt
  if (!prompt) return
  installPrompt = null
  emit()
  await prompt.prompt()
}
