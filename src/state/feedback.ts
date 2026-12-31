// Sends the reader's message to the Worker that emails it to the developer (repo Nxt.UI, feedback-worker), and keeps one that was not
// sent on the device. Nothing is sent before "إرسال" is tapped.
import { MAX_TEXT, NO_DRAFT, deviceName, parseDraft, type FeedbackDetails, type FeedbackDraft } from '../domain/feedback'
import { createPersistedStore } from './persisted'

const ADDRESS = 'https://nxt-feedback.rami13195.workers.dev/'

export const draftStore = createPersistedStore<FeedbackDraft>('safha:feedback:v1', NO_DRAFT, parseDraft)

export const detailsNow = (page: string): FeedbackDetails => ({
  version: __VERSION__,
  page,
  device: deviceName(navigator.userAgent, navigator.maxTouchPoints > 1),
  screen: `${innerWidth} × ${innerHeight}`,
  language: 'ar',
})

export type FeedbackResult = { number: string } | { failed: 'offline' | 'many' | 'email' | 'other' }

/** There is a number only when the email was accepted: it is in the subject the developer sees */
export async function sendFeedback(draft: FeedbackDraft, details: FeedbackDetails | null, website: string): Promise<FeedbackResult> {
  if (!navigator.onLine) return { failed: 'offline' }
  try {
    const response = await fetch(ADDRESS, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, app: 'safha', text: draft.text.trim().slice(0, MAX_TEXT), email: draft.email.trim(), website, details: draft.kind === 'problem' ? details : null }),
      signal: AbortSignal.timeout(20_000),
    })
    if (response.status === 429) return { failed: 'many' }
    const answer = (await response.json()) as { number?: unknown; error?: unknown } | null
    if (response.ok && typeof answer?.number === 'string' && answer.number) return { number: answer.number }
    return { failed: response.status === 400 && answer?.error === 'email' ? 'email' : 'other' }
  } catch {
    return { failed: 'other' }
  }
}
