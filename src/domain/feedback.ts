// What the reader tells the developer: the message as it is written, and what a report of a problem adds to it.
// The fields and rules are those of the Worker that emails it (repo Nxt.UI, feedback-worker).

export const KINDS = ['problem', 'idea', 'other'] as const
export type FeedbackKind = (typeof KINDS)[number]

export interface FeedbackDraft {
  /** Sent again with the same id, it is the same message for the Worker */
  id: string
  kind: FeedbackKind
  text: string
  email: string
}

export interface FeedbackDetails {
  version: string
  page: string
  device: string
  screen: string
  language: string
}

export const MAX_TEXT = 2000

export const NO_DRAFT: FeedbackDraft = { id: '', kind: 'problem', text: '', email: '' }

export function parseDraft(raw: unknown): FeedbackDraft {
  const d = (raw ?? {}) as Partial<Record<keyof FeedbackDraft, unknown>>
  if (typeof d.id !== 'string' || typeof d.text !== 'string' || typeof d.email !== 'string') return NO_DRAFT
  return { id: d.id, text: d.text, email: d.email, kind: KINDS.find((k) => k === d.kind) ?? 'problem' }
}

export const canSend = (draft: FeedbackDraft) => draft.text.trim().length >= 3

/** No address is fine: it is only for a reply */
export function goodEmail(value: string) {
  const email = value.trim()
  return email === '' || (email.length <= 200 && /^[^\s@,;:<>()"[\]\\]+@[^\s@,;:<>()"[\]\\]+\.[^\s@,;:<>()"[\]\\]+$/.test(email))
}

const DEVICES: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Macintosh/, 'Mac'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
]
const BROWSERS: [RegExp, string][] = [
  [/Edg\w*\/(\d+)/, 'Edge'],
  [/OPR\/(\d+)/, 'Opera'],
  [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
  [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'],
  [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'],
  [/Version\/(\d+).*Safari/, 'Safari'],
]

/** "iPhone · Safari 27", from what the browser says about itself. An iPad says it is a Mac, but one with a touch screen */
export function deviceName(ua: string, touch: boolean) {
  const device = touch && ua.includes('Macintosh') ? 'iPad' : DEVICES.find(([rule]) => rule.test(ua))?.[1]
  const browser = BROWSERS.find(([rule]) => rule.test(ua))
  return [device, browser && `${browser[1]} ${ua.match(browser[0])![1]}`].filter(Boolean).join(' · ')
}
