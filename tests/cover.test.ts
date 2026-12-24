import { describe, expect, it } from 'vitest'
import { coverColors, coverTitleSize } from '../src/domain/cover'

describe('generated covers', () => {
  it('give a title the same colours every time', () => {
    expect(coverColors('الأيام')).toEqual(coverColors('الأيام'))
  })

  it('set a short title large, and a long one smaller', () => {
    expect(coverTitleSize('الأيام', 'rtl')).toBe(17)
    expect(coverTitleSize('حديث الأربعاء: مقالات في الأدب', 'rtl')).toBe(14.5)
    expect(coverTitleSize('الأيام: مذكرات طويلة العنوان في طفولة كاتب', 'rtl')).toBe(12)
    expect(coverTitleSize('كتاب طويل '.repeat(9), 'rtl')).toBe(9)
    expect(coverTitleSize('Emma', 'ltr')).toBe(13)
  })

  it('keep a title that is one long word large enough to read', () => {
    expect(coverTitleSize('a_file_name_without_any_spaces_in_it', 'rtl')).toBe(8)
    expect(coverTitleSize('a_file_name_without_any_spaces_in_it', 'ltr')).toBe(8)
  })
})
