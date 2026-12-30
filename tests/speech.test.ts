import { describe, expect, it } from 'vitest'
import { pickVoice, pieces } from '../src/domain/speech'

const said = (text: string, breaks: number[] = [], from = 0, to = text.length) => pieces(text, breaks, from, to).map((p) => text.slice(p.s, p.e))

describe('reading aloud', () => {
  it('cuts at sentences and paragraphs, not inside a number', () => {
    expect(said('كم؟ دفع 3.5 دنانير. «انتهى.» ثم مضى')).toEqual(['كم؟', 'دفع 3.5 دنانير.', '«انتهى.»', 'ثم مضى'])
    expect(said('العنوانالنص هنا', [0, 7])).toEqual(['العنوان', 'النص هنا'])
  })

  it('starts and ends where it is told, and leaves out what has nothing to say', () => {
    expect(said('أول. *** ثان. ثالث.', [], 4, 13)).toEqual(['*** ثان.'])
    expect(said('أول. ... ثان.')).toEqual(['أول.', 'ثان.'])
  })

  it('cuts a long sentence without losing a word', () => {
    const text = `${'كلمة طويلة، '.repeat(60)}آخر`
    const parts = said(text)
    expect(Math.max(...parts.map((p) => p.length))).toBeLessThanOrEqual(220)
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(text)
    expect(said('ا'.repeat(500)).join('')).toHaveLength(500)
  })

  it('uses only voices of the device, in the language of the book', () => {
    const v = (lang: string, localService = true, d = false) => ({ lang, localService, default: d })
    expect(pickVoice([v('en-US'), v('ar-SA', false), v('ar_EG')], 'ar')?.lang).toBe('ar_EG')
    expect(pickVoice([v('ar-SA', false)], 'ar')).toBeUndefined()
    expect(pickVoice([v('ar-SA'), v('ar-EG', true, true)], 'ar')?.lang).toBe('ar-EG')
  })
})
