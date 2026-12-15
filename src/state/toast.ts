// One short message at a time at the bottom of the screen (Toaster in src/components/Toaster.tsx shows it). After
// something is removed, the message carries an Undo button.
import { useSyncExternalStore } from 'react'

export interface ToastMessage {
  text: string
  id: number
  /** Puts back what was just removed; the message offers it as "تراجع" */
  undo?: () => void
}

let message: ToastMessage | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function hideIn(ms: number) {
  clearTimeout(timer)
  timer = setTimeout(() => {
    message = null
    emit()
  }, ms)
}

export function toast(text: string, ms = 2600) {
  message = { text, id: Date.now() }
  emit()
  hideIn(ms)
}

/** A message with an Undo button, after something was removed. It stays longer, so there is time to reach the button */
export function toastUndo(text: string, undo: () => void, ms = 6000) {
  message = { text, id: Date.now(), undo }
  emit()
  hideIn(ms)
}

/** Runs the message's undo, once, and clears the message */
export function undoToast() {
  const undo = message?.undo
  clearToast()
  undo?.()
}

/** Keeps the message on screen while a finger, the pointer or the keyboard is on it */
export function holdToast() {
  clearTimeout(timer)
}

export function releaseToast() {
  if (message) hideIn(2600)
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
