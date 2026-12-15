// One short message at a time at the bottom of the screen (Toaster in src/components/Toaster.tsx shows it).
import { useSyncExternalStore } from 'react'

let message: { text: string; id: number } | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function toast(text: string, ms = 2600) {
  message = { text, id: Date.now() }
  emit()
  clearTimeout(timer)
  timer = setTimeout(() => {
    message = null
    emit()
  }, ms)
}

/** Clears the message now, e.g. when a sheet opens over it */
export function clearToast() {
  clearTimeout(timer)
  if (!message) return
  message = null
  emit()
}

export const useToast = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => message,
  )
