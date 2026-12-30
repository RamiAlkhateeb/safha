// The reading goal and the time read each day. Time counts while a book is open, on screen, and someone is there: a touch
// or key in the last minutes, or the book being read aloud.
import { NO_LOG, addTime, parseLog, type ReadingLog } from '../domain/goal'
import { createPersistedStore } from './persisted'

export const readingLogStore = createPersistedStore<ReadingLog>('safha:reading:v1', NO_LOG, parseLog)

/** A page of small text takes a slow reader less than this (ms) */
const IDLE = 3 * 60 * 1000
const TICK = 5000

/** Counts reading time until the function it returns is called. `listening`: is the book being read aloud now? */
export function countReading(listening: () => boolean): () => void {
  let active = Date.now()
  let last = Date.now()
  const here = () => {
    active = Date.now()
  }
  const count = () => {
    const now = Date.now()
    const passed = now - last
    last = now
    // a longer gap is a phone that slept, not reading
    if (passed <= 0 || passed > TICK * 3) return
    if (listening() || (!document.hidden && now - active < IDLE)) readingLogStore.update((log) => addTime(log, new Date(now), passed / 1000))
  }
  const timer = setInterval(count, TICK)
  const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'] as const
  for (const type of events) window.addEventListener(type, here, { passive: true })
  // time out of sight is not counted, and coming back starts anew
  const onVisible = () => {
    if (listening()) return
    last = Date.now()
    if (!document.hidden) here()
  }
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    count()
    clearInterval(timer)
    for (const type of events) window.removeEventListener(type, here)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
