// PDFs for the tests, printed by the browser itself, and what both PDF test files do with them.
import { expect, type Browser, type Page } from '@playwright/test'

type Doc = { lang: string; title: string; chapters: string[]; landscape?: boolean }

export const ARABIC: Doc = { lang: 'ar', title: 'رسالة في القراءة', chapters: ['المقدمة', 'الفصل الأول', 'الفصل الثاني', 'الفصل الثالث', 'الخاتمة'] }
export const ENGLISH: Doc = { lang: 'en', title: 'On Reading', chapters: ['Preface', 'One', 'Two', 'Three'] }

/** A PDF of one page to a chapter, with a contents list */
export async function print(browser: Browser, { lang, title, chapters, landscape }: Doc): Promise<Buffer> {
  const page = await browser.newPage()
  const words = lang === 'ar' ? 'هذا نص للتجربة في كتاب من كتب القراءة. ' : 'Some words to try a book of reading with. '
  await page.setContent(
    `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><title>${title}</title><body>` +
      chapters.map((c) => `<section style="break-after:page"><h1>${c}</h1><p style="font-size:20px">${words.repeat(20)}</p></section>`).join('').replace(/break-after:page(?!.*break-after:page)/s, '') +
      '</body></html>',
  )
  const file = await page.pdf({ format: 'A5', landscape })
  await page.close()
  return withContents(file, chapters)
}

/**
 * The file with a contents list, one line to a page, added at its end as PDF allows. The browser can print one too, but
 * its Arabic titles are made from the letters' shapes, and differ with the computer's fonts
 */
function withContents(file: Buffer, titles: string[]): Buffer {
  const text = file.toString('latin1')
  const root = Number(text.match(/\/Root (\d+) 0 R/)![1])
  const info = text.match(/\/Info (\d+) 0 R/)![1]
  const size = Number(text.match(/\/Size (\d+)/)![1])
  const before = text.match(/startxref\s+(\d+)\s+%%EOF\s*$/)![1]
  const catalog = text.match(new RegExp(`(?:^|\\n)${root} 0 obj\\s*<<([\\s\\S]*?)>>\\s*endobj`))![1]
  const utf16 = (s: string) => `<FEFF${[...s].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}>`
  const line = (i: number) => size + 1 + i
  const objects: [number, string][] = [
    [root, `<<${catalog}/Outlines ${size} 0 R>>`],
    [size, `<</First ${line(0)} 0 R/Last ${line(titles.length - 1)} 0 R/Count ${titles.length}>>`],
    ...titles.map((t, i): [number, string] => [
      line(i),
      `<</Title ${utf16(t)}/Parent ${size} 0 R/Dest [${i} /Fit]${i ? `/Prev ${line(i - 1)} 0 R` : ''}${i < titles.length - 1 ? `/Next ${line(i + 1)} 0 R` : ''}>>`,
    ]),
  ]
  let out = text.endsWith('\n') ? text : `${text}\n`
  let table = 'xref\n'
  for (const [id, body] of objects) {
    table += `${id} 1\n${String(out.length).padStart(10, '0')} 00000 n \n`
    out += `${id} 0 obj\n${body}\nendobj\n`
  }
  const at = out.length
  out += `${table}trailer\n<</Size ${size + 1 + titles.length}/Root ${root} 0 R/Info ${info} 0 R/Prev ${before}>>\nstartxref\n${at}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

export async function add(page: Page, name: string, buffer: Buffer) {
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'application/pdf', buffer })
}

export const status = (page: Page) => page.locator('.status')
export const sheetOf = (page: Page, n: number) => page.locator(`.pdf-page[data-page="${n}"]`)

/** The page is drawn: it has dark letters on light paper, not an empty sheet */
export const drawn = (page: Page, n: number) =>
  expect
    .poll(() =>
      sheetOf(page, n).locator('canvas').evaluateAll((all) => {
        const c = all[0] as HTMLCanvasElement | undefined
        if (!c) return 0
        const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height)
        let dark = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] < 100 && data[i + 3] > 200) dark++
        return dark
      }),
    )
    .toBeGreaterThan(200)
