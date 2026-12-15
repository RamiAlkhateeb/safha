import { describe, expect, it } from 'vitest'
import { counted, duration, num, pageOf, percent } from '../src/domain/format'

describe('Arabic numbers and durations', () => {
  it('writes Arabic-Indic digits', () => {
    expect(num(2026)).toBe('٢٬٠٢٦')
    expect(percent(0.123)).toBe('١٢٪')
    expect(percent(1.4)).toBe('١٠٠٪')
    expect(pageOf(3, 12)).toBe('صفحة ٣ من ١٢')
  })

  it('follows Arabic number agreement', () => {
    const forms = ['دقيقة', 'دقيقتان', 'دقائق'] as const
    expect(counted(1, forms)).toBe('دقيقة')
    expect(counted(2, forms)).toBe('دقيقتان')
    expect(counted(3, forms)).toBe('٣ دقائق')
    expect(counted(10, forms)).toBe('١٠ دقائق')
    expect(counted(11, forms)).toBe('١١ دقيقة')
    expect(counted(45, forms)).toBe('٤٥ دقيقة')
  })

  it('says reading time in words', () => {
    expect(duration(0.3)).toBe('أقل من دقيقة')
    expect(duration(4)).toBe('٤ دقائق')
    expect(duration(60)).toBe('ساعة')
    expect(duration(80)).toBe('ساعة و٢٠ دقيقة')
    expect(duration(125)).toBe('ساعتان و٥ دقائق')
    expect(duration(181)).toBe('٣ ساعات ودقيقة')
  })
})
