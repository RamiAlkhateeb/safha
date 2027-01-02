// Keeps this device and the account the same while someone is signed in: places, highlights and notes, bookmarks,
// libraries, the reading goal, and the free books on the home page. The stores stay what the screens read, so reading
// never waits for a connection. The rules are in src/domain/sync.ts, the table in supabase/migrations/.
//
// Added books are not sent, nor the place and marks in them. Settings stay on each device: a phone and a laptop differ.
import { useSyncExternalStore } from 'react'
import { NO_LOG, parseLog, type ReadingLog } from '../domain/goal'
import { parseLibraries, type Library } from '../domain/libraries'
import { isAdded, mergeItems, mergeMarks, mergePositions, mergeReading, same, type Items } from '../domain/sync'
import type { Bookmark, Highlight, Position } from '../domain/types'
import { getAuth, onAuth } from './auth'
import { readingLogStore } from './goal'
import { createPersistedStore, type Store } from './persisted'
import { bookmarksStore, highlightsStore, librariesStore, positionsStore, prefsStore } from './reading'
import { loadSupabase } from './supabase'

/** One kind of data: how the account keeps it, and how the two copies become one */
interface Kind {
  store: Store<never>
  /** This device's copy, as the account keeps it */
  read: () => object
  /** Puts the account's copy together with this device's. `fresh`: this device's belongs to someone else */
  take: (base: object | undefined, remote: object, fresh: boolean) => void
  /** How long a change can wait to be sent (ms) */
  wait: number
}

const SOON = 2500
const LATER = 20_000
const HOME = 'home:'

/** Only things: a damaged entry must not reach the screens */
const items = <T,>(raw: object | undefined): Items<T> =>
  Object.fromEntries(Object.entries(raw ?? {}).filter(([, v]) => v && typeof v === 'object')) as Items<T>
const byId = <T extends { id: string }>(list: readonly T[]): Items<T> => Object.fromEntries(list.map((x) => [x.id, x]))
const here = <T extends { book: string }>(x: T) => isAdded(x.book)

function marks<T extends Highlight | Bookmark>(store: Store<T[]>): Kind {
  const read = () => byId(store.read().filter((x) => !here(x)))
  return {
    store: store as unknown as Store<never>,
    read,
    take(base, remote, fresh) {
      const merged = mergeMarks(items<T>(base), fresh ? {} : read(), items<T>(remote))
      store.update((list) => {
        const order = list.filter((x) => here(x) || merged[x.id]).map((x) => (here(x) ? x : merged[x.id]))
        return [...order, ...Object.values(merged).filter((x) => !order.some((o) => o.id === x.id))]
      })
    },
    wait: SOON,
  }
}

const KINDS = {
  positions: {
    store: positionsStore as unknown as Store<never>,
    read: () => Object.fromEntries(Object.entries(positionsStore.read()).filter(([id]) => !isAdded(id))),
    take(base, remote, fresh) {
      const all = positionsStore.read()
      const merged = mergePositions(items<Position>(base), fresh ? {} : (this.read() as Items<Position>), items<Position>(remote))
      const added = Object.fromEntries(Object.entries(all).filter(([id]) => isAdded(id)))
      const next: Items<Position> = { ...added, ...merged }
      positionsStore.set(next)
      // the band shows the book read last, on whichever device
      const [last] = Object.entries(next).sort(([, a], [, b]) => b.at - a.at)
      if (last && last[1].at > (all[prefsStore.read().last ?? '']?.at ?? 0)) prefsStore.update((p) => ({ ...p, last: last[0] }))
    },
    wait: LATER,
  },
  highlights: marks(highlightsStore),
  bookmarks: marks(bookmarksStore),
  libraries: {
    store: librariesStore as unknown as Store<never>,
    read: () => byId(librariesStore.read()),
    take(base, remote, fresh) {
      const merged = mergeItems(items<Library>(base), fresh ? {} : byId(librariesStore.read()), byId(parseLibraries(Object.values(remote))))
      // an id starts with the time it was made: the newest first
      librariesStore.set(Object.values(merged).sort((a, b) => (a.id < b.id ? 1 : -1)))
    },
    wait: SOON,
  },
  reading: {
    store: readingLogStore as unknown as Store<never>,
    read: () => readingLogStore.read(),
    take(base, remote, fresh) {
      const local: ReadingLog = fresh ? NO_LOG : readingLogStore.read()
      readingLogStore.set(mergeReading(base && parseLog(base), local, parseLog(remote)))
    },
    wait: LATER,
  },
  // The free books on the home page. The table takes no new kinds, so they are in the row that had those deleted from it,
  // each with a name an older version of the app finds no book for; what such a version left there is passed over
  hidden: {
    store: prefsStore as unknown as Store<never>,
    read: () => Object.fromEntries(prefsStore.read().home.map((id) => [HOME + id, true])),
    take(base, remote, fresh) {
      const ours = (all: object | undefined): Items => Object.fromEntries(Object.entries(all ?? {}).filter(([k]) => k.startsWith(HOME)))
      const merged = mergeItems(ours(base), fresh ? {} : ours(this.read()), ours(remote))
      prefsStore.update((p) => ({ ...p, home: Object.keys(merged).map((k) => k.slice(HOME.length)) }))
    },
    wait: SOON,
  },
} satisfies Record<string, Kind>
type Key = keyof typeof KINDS
const KEYS = Object.keys(KINDS) as Key[]
const kind = (key: Key): Kind => KINDS[key]
const EMPTY: Record<Key, object> = { positions: {}, highlights: {}, bookmarks: {}, libraries: {}, reading: NO_LOG, hidden: {} }

/** The copy this device and the account last had in common, and its number there */
interface Common {
  /** Whose data is on this device; it stays after signing out, so another account's is not mixed with it */
  owner: string | null
  seen: Partial<Record<Key, { rev: number; data: object }>>
}
const NONE: Common = { owner: null, seen: {} }
const common = createPersistedStore<Common>('safha:sync:v1', NONE, (raw) => {
  const r = raw as Partial<Common> | null
  return typeof r?.owner === 'string' && r.seen && typeof r.seen === 'object' ? { owner: r.owner, seen: r.seen } : NONE
})

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline' | 'failed'
let status: SyncStatus = 'off'
const listeners = new Set<() => void>()
function setStatus(s: SyncStatus) {
  if (s === status) return
  status = s
  listeners.forEach((l) => l())
}
export const useSyncStatus = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )

const changed = () => KEYS.filter((k) => !same(kind(k).read(), common.read().seen[k]?.data ?? EMPTY[k]))

let user: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let due = Infinity
let pulled = 0

interface Row {
  key: Key
  rev: number
  data: object
}

async function pull(id: string) {
  const sb = await loadSupabase()
  const heads = await sb.from('safha_state').select('key,rev').eq('user_id', id)
  if (heads.error) throw heads.error
  const { owner, seen } = common.read()
  const known = (heads.data as Omit<Row, 'data'>[]).filter((h) => KEYS.includes(h.key))
  const news = known.filter((h) => owner !== id || seen[h.key]?.rev !== h.rev).map((h) => h.key)
  const rows = news.length ? await sb.from('safha_state').select('key,rev,data').eq('user_id', id).in('key', news) : { data: [], error: null }
  if (rows.error) throw rows.error
  if (user !== id) return

  // from here to the end nothing waits, so the reader can't change anything in between
  const fresh = owner !== null && owner !== id
  const next: Common = { owner: id, seen: owner === id ? { ...common.read().seen } : {} }
  for (const key of KEYS) {
    const row = (rows.data as Row[]).find((r) => r.key === key)
    if (row) {
      kind(key).take(next.seen[key]?.data, row.data, fresh)
      next.seen[key] = { rev: row.rev, data: row.data }
    } else if (!known.some((h) => h.key === key)) {
      // the account has none: this device's copy is new there, and not deleted there
      delete next.seen[key]
      if (fresh) kind(key).take(undefined, EMPTY[key], true)
    }
  }
  common.set(next)
  pulled = Date.now()
}

/** Sends what changed. True when another device saved something meanwhile: it must be read first */
async function push(id: string): Promise<boolean> {
  const sb = await loadSupabase()
  let late = false
  let failed: unknown
  // each on its own, so one that is refused does not hold back the rest
  for (const key of changed()) {
    if (user !== id) return false
    const data = kind(key).read()
    const rev = common.read().seen[key]?.rev
    const { data: saved, error } = rev
      ? await sb.from('safha_state').update({ data }).eq('user_id', id).eq('key', key).eq('rev', rev).select('rev')
      : await sb.from('safha_state').insert({ user_id: id, key, data }).select('rev')
    if (error && error.code !== '23505') failed = error
    else if (!saved?.length) late = true
    else common.update((c) => ({ ...c, seen: { ...c.seen, [key]: { rev: (saved[0] as Row).rev, data } } }))
  }
  if (failed) throw failed
  return late
}

let running: Promise<void> | undefined
async function cycle(id: string, read: boolean) {
  const work = async () => {
    // another tab may have just done it
    if (!read && !changed().length) return
    setStatus('syncing')
    let again = read || common.read().owner !== id
    for (let i = 0; i < 4; i++) {
      if (again) await pull(id)
      if (user !== id || !(again = await push(id))) return
    }
    throw new Error('the account keeps changing')
  }
  try {
    // one tab at a time: they share the common copy
    await (navigator.locks ? navigator.locks.request('safha-sync', work) : work())
    if (user === id) setStatus('synced')
  } catch {
    if (user !== id) return
    setStatus(navigator.onLine ? 'failed' : 'offline')
    schedule(60_000)
  }
}

/** Runs after the one before it */
function sync(read: boolean): Promise<void> {
  clearTimeout(timer)
  due = Infinity
  const id = user
  if (!id) return Promise.resolve()
  return (running = (running ?? Promise.resolve()).then(() => (user === id ? cycle(id, read) : undefined)))
}

function schedule(wait: number) {
  const at = Date.now() + wait
  if (at >= due) return
  clearTimeout(timer)
  due = at
  timer = setTimeout(() => void sync(false), wait)
}

/** What is not sent yet, before signing out: not for long, as there may be no connection */
export const syncNow = () => Promise.race([sync(false), new Promise<void>((done) => setTimeout(done, 4000))])

/** After the account was deleted: what is here belongs to no one, and joins the next account */
export const forgetAccount = () => common.set(NONE)

/** Once, from main.tsx */
export function startSync() {
  for (const key of KEYS) kind(key).store.subscribe(() => user && schedule(kind(key).wait))
  const follow = () => {
    const { status: s, user: u } = getAuth()
    const id = s === 'in' ? (u?.id ?? null) : null
    if (id === user) return
    user = id
    if (id) void sync(true)
    else {
      clearTimeout(timer)
      due = Infinity
      setStatus('off')
    }
  }
  onAuth(follow)
  follow()
  addEventListener('online', () => void sync(true))
  document.addEventListener('visibilitychange', () => {
    // leaving sends what waits; coming back looks for what other devices did
    if (document.hidden) void sync(false)
    else if (Date.now() - pulled > 60_000) void sync(true)
  })
}
