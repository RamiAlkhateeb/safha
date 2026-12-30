// The Supabase project behind accounts, shared with Zubda. Optional: without the two build variables there are no accounts
// and nothing here runs. Both values are public by design; the tables' rules protect the data (supabase/migrations).
import type { SupabaseClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const accountsEnabled = /^https?:\/\//.test(url) && key.length > 20

/**
 * Where the sign-in is kept in localStorage, by the Supabase library itself. A name of our own: Zubda can be on the same
 * address, and signing out of one must not sign out of the other
 */
const SESSION = 'safha-auth'

let client: Promise<SupabaseClient> | undefined

/** The client, loaded when it is first needed */
export function loadSupabase(): Promise<SupabaseClient> {
  if (!accountsEnabled) return Promise.reject(new Error('no accounts'))
  client ??= import('@supabase/supabase-js').then(
    ({ createClient }) => createClient(url, key, { auth: { storageKey: SESSION } }),
    (e: unknown) => {
      client = undefined // it can be tried again
      throw e
    },
  )
  return client
}

/** Who is signed in, as kept in this browser: known at once and without a connection */
export function storedUser(): unknown {
  try {
    return (JSON.parse(localStorage.getItem(SESSION) ?? 'null') as { user?: unknown } | null)?.user ?? null
  } catch {
    return null
  }
}

export function dropSession() {
  try {
    localStorage.removeItem(SESSION)
  } catch {
    /* storage blocked: nothing was kept */
  }
}

/** Opened from the link in an email (a new password, a new address)? */
export const fromEmailLink = () => /[#&?](access_token|code|error_code)=/.test(location.hash + location.search)
