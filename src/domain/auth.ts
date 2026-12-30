// The rules of the account screens, the same as Zubda's (the two share their accounts).

/** The project's own setting must be at least this too */
export const MIN_PASSWORD = 8

export const passwordChecks = (password: string) => ({
  length: password.length >= MIN_PASSWORD,
  number: /\d/.test(password),
  // of any script: an Arabic one counts
  letter: /\p{L}/u.test(password),
})
export const passwordOk = (password: string): boolean => Object.values(passwordChecks(password)).every(Boolean)

/** Only its shape: the server is the judge */
export const isEmail = (typed: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(typed.trim())

export const cleanPerson = (typed: string): string => typed.replace(/\s+/g, ' ').trim().slice(0, 40)

/** Typed before an account is deleted */
export const DELETE_WORD = 'حذف'
export const deleteConfirmed = (typed: string): boolean => typed.trim() === DELETE_WORD

/** Why something failed */
export type AuthError = 'invalid' | 'exists' | 'weak' | 'same' | 'email' | 'rate' | 'network' | 'unknown'

export function authError(e: unknown): AuthError {
  const { code = '', status, message = '' } = (e ?? {}) as { code?: string; status?: number; message?: string }
  const msg = message.toLowerCase()
  if (code === 'invalid_credentials' || msg.includes('invalid login')) return 'invalid'
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered')) return 'exists'
  if (code === 'same_password') return 'same'
  if (code.includes('rate_limit') || status === 429) return 'rate'
  if (status === 0 || msg.includes('fetch') || msg.includes('network')) return 'network'
  if (code === 'weak_password') return 'weak'
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'email'
  return 'unknown'
}
