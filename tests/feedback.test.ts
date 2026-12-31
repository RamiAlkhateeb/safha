import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NO_DRAFT, canSend, deviceName, goodEmail, parseDraft, type FeedbackDraft } from '../src/domain/feedback'
import { sendFeedback } from '../src/state/feedback'

const draft: FeedbackDraft = { id: 'a1', kind: 'problem', text: ' لا يفتح الكتاب ', email: ' sam@example.com ' }
const details = { version: '1', page: '/', device: 'iPhone', screen: '390 × 844', language: 'ar' }

describe('feedback', () => {
  it('knows a message and an address that can be sent', () => {
    expect(canSend(draft)).toBe(true)
    expect(canSend({ ...draft, text: '  a ' })).toBe(false)
    for (const email of ['', ' a@b.co ']) expect(goodEmail(email)).toBe(true)
    for (const email of ['nobody', 'a@b', 'a@b.c, d@e.f', 'A <a@b.c>']) expect(goodEmail(email)).toBe(false)
  })

  it('reads a kept message, and starts anew from anything else', () => {
    expect(parseDraft({ ...draft })).toEqual(draft)
    expect(parseDraft({ ...draft, kind: 'x' }).kind).toBe('problem')
    for (const raw of [null, 5, {}, { id: 'a', text: 1, email: '' }]) expect(parseDraft(raw)).toEqual(NO_DRAFT)
  })

  it('names the device and the browser', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15'
    expect(deviceName(mac, false)).toBe('Mac · Safari 27')
    expect(deviceName(mac, true)).toBe('iPad · Safari 27')
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0', false)).toBe('Windows · Edge 140')
    expect(deviceName('something else', false)).toBe('')
  })
})

describe('sending feedback', () => {
  const answer = vi.fn<typeof fetch>()
  beforeEach(() => {
    vi.stubGlobal('fetch', answer)
    vi.stubGlobal('navigator', { onLine: true })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    answer.mockReset()
  })
  const asked = () => JSON.parse(answer.mock.calls[0][1]!.body as string) as Record<string, unknown>

  it('sends what the Worker reads, and the details only with a problem', async () => {
    answer.mockImplementation(() => Promise.resolve(Response.json({ number: 'K7M4Q2' })))
    expect(await sendFeedback(draft, details, '')).toEqual({ number: 'K7M4Q2' })
    expect(asked()).toEqual({ id: 'a1', app: 'safha', kind: 'problem', text: 'لا يفتح الكتاب', email: 'sam@example.com', website: '', details })
    answer.mockClear()
    await sendFeedback({ ...draft, kind: 'idea' }, details, '')
    expect(asked().details).toBeNull()
  })

  it('says sent only when it was', async () => {
    const cases: [Response, string][] = [
      [Response.json({ error: 'too_many' }, { status: 429 }), 'many'],
      [Response.json({ error: 'email' }, { status: 400 }), 'email'],
      [Response.json({ error: 'email' }, { status: 502 }), 'other'],
      [Response.json({}), 'other'],
      [new Response('<html>'), 'other'],
    ]
    for (const [response, failed] of cases) {
      answer.mockResolvedValueOnce(response)
      expect(await sendFeedback(draft, details, '')).toEqual({ failed })
    }
    answer.mockRejectedValueOnce(new TypeError('no connection'))
    expect(await sendFeedback(draft, details, '')).toEqual({ failed: 'other' })
    vi.stubGlobal('navigator', { onLine: false })
    expect(await sendFeedback(draft, details, '')).toEqual({ failed: 'offline' })
  })
})
