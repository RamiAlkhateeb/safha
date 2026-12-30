// Who is signed in, and everything done to an account. The screens (src/account/) call only this file.
import type { SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { authError, type AuthError } from '../domain/auth'
import { accountsEnabled, dropSession, fromEmailLink, loadSupabase, storedUser } from './supabase'

export interface User {
  id: string
  email: string
  name: string
}
export interface Auth {
  /** `loading`: opened from an email's link, being read. `recovery`: from the link for a new password */
  status: 'out' | 'loading' | 'in' | 'recovery'
  user: User | null
}
export type Result = { ok: true; /** False after signing up when the email must be confirmed first */ signedIn: boolean } | { ok: false; error: AuthError }

function toUser(raw: unknown): User | null {
  const u = raw as { id?: unknown; email?: unknown; user_metadata?: { name?: unknown } } | null
  if (typeof u?.id !== 'string') return null
  const name = u.user_metadata?.name
  return { id: u.id, email: typeof u.email === 'string' ? u.email : '', name: typeof name === 'string' ? name : '' }
}

const known = accountsEnabled ? toUser(storedUser()) : null
let auth: Auth = known ? { status: 'in', user: known } : { status: accountsEnabled && fromEmailLink() ? 'loading' : 'out', user: null }
const listeners = new Set<() => void>()
function set(next: Auth) {
  auth = next
  listeners.forEach((l) => l())
}
export const getAuth = () => auth
export const onAuth = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useAuth = () => useSyncExternalStore(onAuth, getAuth)

let listening: Promise<SupabaseClient> | undefined
/** The client, with what happens to the session followed from its first use */
function connect(): Promise<SupabaseClient> {
  listening ??= loadSupabase().then(
    (sb) => {
      sb.auth.onAuthStateChange((event, session) => {
        const user = toUser(session?.user)
        if (event === 'PASSWORD_RECOVERY') set({ status: 'recovery', user })
        else if (user) set({ status: auth.status === 'recovery' ? 'recovery' : 'in', user })
        // without a connection a session that ran out can't be renewed, and is still there: that is not signed out
        else if (event === 'SIGNED_OUT' || !storedUser()) set({ status: 'out', user: null })
      })
      return sb
    },
    (e: unknown) => {
      listening = undefined
      throw e
    },
  )
  return listening
}

/** Once, from main.tsx. Someone who is not signed in does not load the client */
export function startAuth() {
  if (auth.status === 'out') return
  connect().catch(() => auth.status === 'loading' && set({ status: 'out', user: null }))
}

async function run(fn: (sb: SupabaseClient) => Promise<{ error: unknown; data?: unknown }>): Promise<Result> {
  try {
    const { error, data } = await fn(await connect())
    if (error) return { ok: false, error: authError(error) }
    const user = toUser((data as { session?: { user?: unknown } | null } | null)?.session?.user)
    if (user) set({ status: 'in', user })
    return { ok: true, signedIn: auth.user != null }
  } catch (e) {
    return { ok: false, error: navigator.onLine ? authError(e) : 'network' }
  }
}

/** Where an email's link comes back to. Each address must be allowed in the project (Authentication, URL Configuration) */
const address = (path: string) => `${location.origin}${import.meta.env.BASE_URL}${path}`

export const signIn = (email: string, password: string) => run((sb) => sb.auth.signInWithPassword({ email: email.trim(), password }))
export const signUp = (name: string, email: string, password: string) =>
  run((sb) => sb.auth.signUp({ email: email.trim(), password, options: { data: { name }, emailRedirectTo: address('account') } }))
export const requestReset = (email: string) => run((sb) => sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: address('new-password') }))
export const changeName = (name: string) => run((sb) => sb.auth.updateUser({ data: { name } }))
/** The address changes once the link sent to it is opened */
export const changeEmail = (email: string) => run((sb) => sb.auth.updateUser({ email: email.trim() }, { emailRedirectTo: address('account') }))
export const changePassword = (password: string) =>
  run(async (sb) => {
    const res = await sb.auth.updateUser({ password })
    if (!res.error) set({ status: 'in', user: auth.user })
    return res
  })

/** Out of this app on this device only: not of Zubda, nor on other devices */
export async function signOut() {
  try {
    await (await connect()).auth.signOut({ scope: 'local' })
  } catch {
    // the client could not be loaded
  }
  dropSession() // the library keeps it when there is no connection
  set({ status: 'out', user: null })
}

/** Deletes the account and what every app that shares it keeps in it */
export async function deleteAccount(): Promise<Result> {
  const res = await run(async (sb) => await sb.rpc('delete_my_account'))
  if (res.ok) await signOut()
  return res
}
