import { describe, expect, it } from 'vitest'
import { parseMarkdown, poemHTML } from '../src/import/markdown'

describe('Markdown → book', () => {
  it('reads front matter, the title and chapters', () => {
    const p = parseMarkdown('---\ntitle: كتابي\nauthor: كاتب\n---\n\nمقدمة قصيرة.\n\n## الأول\n\nنص.\n\n## الثاني\n\nنص آخر هنا.\n')
    expect(p.title).toBe('كتابي')
    expect(p.author).toBe('كاتب')
    expect(p.lang).toBe('ar')
    expect(p.chapters.map((c) => c.title)).toEqual(['البداية', 'الأول', 'الثاني'])
    expect(p.chapters[2].words).toBe(3)
  })

  it('takes a lone top heading as the title and splits at the next level', () => {
    const p = parseMarkdown('# The Book\n\n## One\n\nText.\n\n## Two\n\nMore text.')
    expect(p.title).toBe('The Book')
    expect(p.lang).toBe('en')
    expect(p.chapters.map((c) => c.title)).toEqual(['One', 'Two'])
  })

  it('splits at H1 when there are several', () => {
    const p = parseMarkdown('# أ\n\nنص\n\n# ب\n\nنص', 'ملف')
    expect(p.title).toBe('ملف')
    expect(p.chapters.map((c) => c.title)).toEqual(['أ', 'ب'])
  })

  it('sets verse in two halves', () => {
    expect(poemHTML('قفا نبك ... بسقط اللوى\nبيت بلا عجز')).toBe(
      '<div class="poem">\n<p class="bayt"><span class="sadr">قفا نبك</span> <span class="ajuz">بسقط اللوى</span></p>\n<p class="bayt"><span class="sadr">بيت بلا عجز</span></p>\n</div>',
    )
    const p = parseMarkdown('## شعر\n\n```poem\nشطر أول ... شطر ثان\n```\n')
    expect(p.chapters[0].html).toContain('<span class="ajuz">شطر ثان</span>')
  })

  it('keeps a direction, a language and joined table cells', () => {
    const p = parseMarkdown('## فصل\n\n<p>المعادلة <span dir="ltr" lang="en">1 + 2 = 3</span></p>\n\n<table><tr><td colspan="2">خلية</td></tr></table>')
    expect(p.chapters[0].html).toMatch(/<span (dir="ltr" lang="en"|lang="en" dir="ltr")>/)
    expect(p.chapters[0].html).toContain('colspan="2"')
  })

  it('drops scripts, handlers, styles, links and foreign classes', () => {
    const p = parseMarkdown('## فصل\n\n<p class="evil poem" style="color:red" onclick="alert(1)">نص <a href="https://example.com">رابط</a></p>\n\n<script>alert(1)</script><img src="https://example.com/x.png">')
    const html = p.chapters[0].html
    expect(html).not.toMatch(/script|onclick|style=|href|example\.com|evil/)
    expect(html).toContain('class="poem"')
    expect(html).toContain('رابط')
  })
})
