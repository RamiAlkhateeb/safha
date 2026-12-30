// Notes on highlights, quotes as pictures, the reading goal, and reading aloud (with a voice made up for the tests).
import { expect, test, type Page } from '@playwright/test'
import { chap, settled } from './reader'

async function select(page: Page) {
  await expect(page.locator('.bayt').first()).toBeVisible()
  await settled(page)
  await page.evaluate(() => {
    const r = document.createRange()
    r.selectNodeContents(document.querySelector('.bayt .sadr')!)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(r)
  })
}

test('a note is written on selected text, kept, shown with it and removed', async ({ page }) => {
  await page.goto('./read/mutanabbi')
  await select(page)
  await page.getByRole('button', { name: 'اكتب ملاحظة' }).click()
  const note = page.getByLabel('ملاحظتك')
  await expect(note).toBeFocused()
  await note.fill('من أجمل المطالع')
  await page.keyboard.press('Escape')
  await expect(page.locator('.flow mark.noted')).toHaveCount(1)

  await page.goto('./?view=highlights')
  await expect(page.locator('.hl-note')).toHaveText('من أجمل المطالع')

  await page.goto('./read/mutanabbi')
  await page.locator('.flow mark.noted').click()
  await note.fill('')
  await page.keyboard.press('Escape')
  await expect(page.locator('.flow mark.y')).toHaveCount(1)
  await expect(page.locator('.flow mark.noted')).toHaveCount(0)
})

test('a quote becomes a picture that can be saved, from the page and from the list', async ({ page }) => {
  await page.goto('./read/mutanabbi')
  await select(page)
  await page.getByRole('button', { name: 'شارك صورة' }).click()
  const sheet = page.getByRole('dialog', { name: 'الاقتباس صورة' })
  const picture = sheet.getByRole('img')
  const size = () => picture.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])
  await expect.poll(size).toEqual([1080, 1350])
  // it stays clear of the buttons under it
  const box = (await picture.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual((await sheet.getByRole('button', { name: 'فاتح' }).boundingBox())!.y)
  const before = await picture.getAttribute('src')
  await sheet.getByRole('button', { name: 'فاتح' }).click()
  await expect(picture).not.toHaveAttribute('src', before!)
  const [download] = await Promise.all([page.waitForEvent('download'), sheet.getByRole('link', { name: 'احفظ الصورة' }).click()])
  expect(download.suggestedFilename()).toBe('safha-quote.png')
  await page.keyboard.press('Escape')

  await select(page)
  await page.getByRole('button', { name: 'تمييز بالأخضر' }).click()
  await page.goto('./?view=highlights')
  await page.getByRole('button', { name: 'شارك صورة' }).click()
  await expect.poll(size).toEqual([1080, 1350])
})

test('reading time counts toward the goal and the days in a row', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  // a first visit is for the books
  await expect(page.locator('.goal')).toHaveCount(0)
  await page.goto('./read/kalila')
  await expect(chap(page)).toBeVisible()
  // a page turned each minute; the phone put down after that counts for three minutes, not for an hour
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('ArrowLeft')
    await page.clock.runFor(60_000)
  }
  const read = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('safha:reading:v1')!).days as Record<string, { sec: number }>)[0].sec)
  const four = await read()
  expect(four).toBeGreaterThan(200)
  expect(four).toBeLessThan(300)
  await page.clock.runFor(60 * 60_000)
  expect(await read()).toBeLessThan(four + 200)

  await page.goto('./')
  await page.getByRole('button', { name: 'حدّد هدفًا يوميًّا للقراءة' }).click()
  await page.getByRole('button', { name: '٥ دقائق' }).click()
  await expect(page.locator('.goal')).toContainText('أتممت هدف اليوم')
  await expect(page.locator('.goal')).toContainText('أيام متتالية: يوم واحد')
})

/** A voice that says each piece when told to (`say`), and keeps what it was given */
async function fakeVoice(page: Page, lang = 'ar-SA') {
  await page.addInitScript((lang) => {
    const w = window as unknown as { spoken: string[]; now: SpeechSynthesisUtterance | null; say: () => void }
    w.spoken = []
    w.now = null
    w.say = () => {
      const u = w.now
      w.now = null
      u?.onend?.(new Event('end') as SpeechSynthesisEvent)
    }
    class Utterance {
      text: string
      constructor(text: string) {
        this.text = text
      }
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ lang, localService: true, default: true, name: 'test' }],
        speak: (u: SpeechSynthesisUtterance) => {
          w.now = u
          w.spoken.push(u.text)
        },
        cancel: () => {
          w.now = null
        },
      },
    })
  }, lang)
}
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)
const say = (page: Page) => page.evaluate(() => (window as unknown as { say: () => void }).say())
const pageNow = async (page: Page) => Number(await page.locator('.chrome-bot input[type="range"]').inputValue())

async function listen(page: Page) {
  await expect(chap(page)).toBeVisible()
  await settled(page)
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'استمع' }).click()
}

test('a book is read aloud: pages turn with it, it pauses, follows the reader and goes on into the next chapter', async ({ page }) => {
  await fakeVoice(page)
  await page.goto('./read/kalila')
  const first = (await chap(page).textContent())!
  await listen(page)
  await expect.poll(() => spoken(page)).toEqual([first.trim()])

  // pausing and going on says the same piece again
  await page.getByRole('button', { name: 'أوقف مؤقتًا' }).click()
  await say(page)
  expect(await spoken(page)).toHaveLength(1)
  await page.getByRole('button', { name: 'تابع القراءة' }).click()
  await expect.poll(() => spoken(page)).toEqual([first.trim(), first.trim()])

  // the pages follow the voice, to the end of the chapter and into the next one
  for (let i = 0; i < 400 && (await pageNow(page)) < 2; i++) await say(page)
  expect(await pageNow(page)).toBe(2)

  // the voice follows the reader: two pages back is the start again
  const before = (await spoken(page)).length
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(before)
  expect((await spoken(page)).at(-1)).toBe(first.trim())

  await expect(async () => {
    await page.evaluate(() => {
      for (let i = 0; i < 20; i++) (window as unknown as { say: () => void }).say()
    })
    expect(await chap(page).textContent()).not.toBe(first)
  }).toPass()
  const second = (await chap(page).textContent())!
  await expect.poll(() => spoken(page)).toContain(second.trim())

  await page.getByRole('button', { name: 'إنهاء القراءة بالصوت' }).click()
  await expect(page.getByRole('toolbar', { name: 'القراءة بالصوت' })).toHaveCount(0)
})

test('without an Arabic voice on the device it says so', async ({ page }) => {
  await fakeVoice(page, 'en-US')
  await page.goto('./read/kalila')
  await listen(page)
  await expect(page.getByText('لا يوجد على هذا الجهاز صوت')).toBeVisible()
  expect(await spoken(page)).toEqual([])
})
