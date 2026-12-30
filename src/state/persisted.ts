// Small values kept in localStorage (settings, reading positions, highlights, bookmarks). Every update re-reads
// storage first, so two open tabs never overwrite each other, and a change in one tab reaches the others.
// Books themselves are too large for localStorage: they live in IndexedDB (library.ts).
import { useSyncExternalStore } from 'react'

export interface Store<T> {
  get(): T
  /** What is in storage now, which another tab may have just changed */
  read(): T
  set(value: T): void
  update(fn: (value: T) => T): void
  subscribe(listener: () => void): () => void
}

export function createPersistedStore<T>(key: string, initial: T, parse: (raw: unknown) => T = (raw) => raw as T): Store<T> {
  const listeners = new Set<() => void>()
  const read = (): T => {
    try {
      const raw = localStorage.getItem(key)
      return raw == null ? initial : parse(JSON.parse(raw))
    } catch {
      return initial
    }
  }
  let value = read()
  const emit = () => listeners.forEach((l) => l())
  const store: Store<T> = {
    get: () => value,
    read: () => (value = read()),
    set(next) {
      value = next
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        /* storage full or blocked: keep the value for this visit */
      }
      emit()
    },
    update(fn) {
      value = read()
      store.set(fn(value))
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== key) return
      value = read()
      emit()
    })
  }
  return store
}

export const useStore = <T,>(store: Store<T>): T => useSyncExternalStore(store.subscribe, store.get, store.get)
