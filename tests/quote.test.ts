import { describe, expect, it } from 'vitest'
import { fit, wrap } from '../src/domain/quote'

const measure = (t: string) => t.length

describe('setting a quote on a picture', () => {
  it('breaks at spaces, and inside a word longer than a line', () => {
    expect(wrap('one two three', 7, measure)).toEqual(['one two', 'three'])
    expect(wrap('abcdefgh ij', 3, measure)).toEqual(['abc', 'def', 'gh', 'ij'])
  })

  it('takes the largest size that fits, and cuts what fits at none', () => {
    const type = { max: 20, min: 10, leading: 1 }
    expect(fit('ab cd', { width: 100, height: 20 }, type, measure)).toEqual({ size: 20, lines: ['ab cd'] })
    const long = fit('word '.repeat(50), { width: 100, height: 20 }, type, measure)
    expect(long.size).toBe(10)
    expect(long.lines).toHaveLength(2)
    expect(long.lines[1]).toMatch(/…$/)
  })
})
