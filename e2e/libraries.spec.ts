// Libraries: the ready-made ones, and those the reader makes.
import { expect, test, type Page } from '@playwright/test'
import { READY_LIBRARIES } from '../src/books/libraries'
import { chap, onHome } from './reader'

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const tab = (page: Page, name: string) => page.getByRole('tab', { name })
const book = (page: Page, title: string) => page.getByRole('link', { name: new RegExp(`^${title}،`) })

async function make(page: Page, name: string, books: string[]) {
  await page.getByRole('button', { name: 'أنشئ مكتبة' }).click()
  const sheet = page.getByRole('dialog', { name: 'مكتبة جديدة' })
  await sheet.getByLabel('اسم المكتبة').fill(name)
  for (const b of books) await sheet.getByRole('checkbox', { name: b }).check()
  await sheet.getByRole('button', { name: 'أنشئ المكتبة' }).click()
  await expect(heading(page, name)).toBeVisible()
}

test('the home page has no books until they are added to it from a library', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByText('لا كتب هنا بعد')).toBeVisible()
  await expect(page.locator('.book, .hero')).toHaveCount(0)
  await page.getByRole('button', { name: 'تصفّح المكتبات' }).click()
  await expect(tab(page, 'المكتبات')).toHaveAttribute('aria-selected', 'true')
  const { name, books } = READY_LIBRARIES[0]
  await page.getByRole('link', { name }).click()
  await expect(heading(page, name)).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(books.length)
  // the ready-made ones can't be changed
  await expect(page.getByRole('button', { name: 'احذف المكتبة' })).toHaveCount(0)

  // reading one does not put it there
  await book(page, 'المال والوقت').click()
  await expect(chap(page)).toBeVisible()
  await page.keyboard.press('Escape')
  const there = page.getByText('في الرئيسية', { exact: true })
  await expect(heading(page, name)).toBeVisible()
  await expect(there).toHaveCount(0)
  await page.getByRole('button', { name: 'أضف «المال والوقت» إلى الرئيسية' }).click()
  await expect(there).toHaveCount(1)

  // back is the list of libraries, then its first tab the home page
  await page.getByRole('button', { name: 'رجوع إلى المكتبات' }).click()
  await expect(tab(page, 'المكتبات')).toHaveAttribute('aria-selected', 'true')
  await tab(page, 'الكتب').click()
  await expect(book(page, 'المال والوقت')).toBeVisible()
  await expect(page.locator('.book')).toHaveCount(1)
  // the address keeps its last slash: without it a reload is outside the service worker's scope
  await expect(page).toHaveURL(/\/safha\/$/)

  // all of a library at once, kept after a reload
  await page.goto(`./libraries/${READY_LIBRARIES[0].id}`)
  await page.getByRole('button', { name: 'أضفها كلها إلى الرئيسية' }).click()
  await expect(there).toHaveCount(books.length)
  await page.goto('./')
  await expect(page.locator('.book')).toHaveCount(books.length)
})

test('a book that is no longer in the app says so, and the home page does without it', async ({ page }) => {
  await onHome(page, 'kalila', 'money-and-time')
  await page.goto('./')
  await expect(page.locator('.book')).toHaveCount(1)
  await page.goto('./read/kalila')
  await expect(page.getByRole('heading', { name: 'لم نجد هذا الكتاب' })).toBeVisible()
})

test('a library can be made, read from, changed and deleted, and its books stay', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.getByRole('button', { name: 'جرّب ملف Markdown تجريبيًّا' }).click()
  await expect(chap(page)).toBeVisible()
  await page.goto('./?view=libraries')

  // it needs a name
  await page.getByRole('button', { name: 'أنشئ مكتبة' }).click()
  await page.getByRole('button', { name: 'أنشئ المكتبة' }).click()
  await expect(page.getByRole('alert')).toHaveText('اكتب اسمًا للمكتبة.')
  await page.keyboard.press('Escape')

  await make(page, 'قراءات الصيف', ['عادات صغيرة للقراءة', 'المال والوقت'])
  await page.reload()
  await expect(page.getByRole('listitem')).toHaveCount(2)

  // a book opened from it comes back to it
  await book(page, 'المال والوقت').click()
  await expect(chap(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(heading(page, 'قراءات الصيف')).toBeVisible()

  await page.getByRole('button', { name: 'عدّل الاسم والكتب' }).click()
  const sheet = page.getByRole('dialog', { name: 'تعديل المكتبة' })
  await sheet.getByLabel('اسم المكتبة').fill('قراءات الشتاء')
  await sheet.getByRole('checkbox', { name: 'المال والوقت' }).uncheck()
  await sheet.getByRole('checkbox', { name: 'ما وراء الأرقام' }).check()
  await sheet.getByRole('button', { name: 'احفظ' }).click()
  await expect(heading(page, 'قراءات الشتاء')).toBeVisible()
  await expect(book(page, 'المال والوقت')).toHaveCount(0)
  await expect(book(page, 'ما وراء الأرقام')).toBeVisible()

  const remove = async () => {
    await page.getByRole('button', { name: 'احذف المكتبة' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'احذف المكتبة' }).click()
    await expect(tab(page, 'المكتبات')).toHaveAttribute('aria-selected', 'true')
    await expect(card).toHaveCount(0)
  }
  const card = page.getByRole('link', { name: /قراءات الشتاء/ })
  await remove()
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(card).toContainText('كتابان')
  await card.click()
  await remove()
  await page.reload()
  await expect(card).toHaveCount(0)
  await tab(page, 'الكتب').click()
  await expect(book(page, 'عادات صغيرة للقراءة')).toBeVisible()
  await expect(page.locator('.book')).toHaveCount(1)
})

test('a deleted book leaves its library until it is put back', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.getByRole('button', { name: 'جرّب ملف Markdown تجريبيًّا' }).click()
  await expect(chap(page)).toBeVisible()
  await page.goto('./?view=libraries')
  await make(page, 'الصيف', ['عادات صغيرة للقراءة', 'المال والوقت'])
  await page.goto('./')
  await page.getByRole('button', { name: 'حذف «عادات صغيرة للقراءة»' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'احذف الكتاب' }).click()
  await expect(book(page, 'عادات صغيرة للقراءة')).toHaveCount(0)
  const card = page.getByRole('link', { name: /الصيف/ })
  await tab(page, 'المكتبات').click()
  await expect(card).toContainText('كتاب واحد')
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(card).toContainText('كتابان')
})

test('a library that is not here says so', async ({ page }) => {
  await page.goto('./libraries/none')
  await expect(page.getByRole('heading', { name: 'لم نجد هذه المكتبة' })).toBeVisible()
  await page.getByRole('link', { name: 'إلى المكتبات' }).click()
  await expect(tab(page, 'المكتبات')).toHaveAttribute('aria-selected', 'true')
})
