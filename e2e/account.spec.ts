// Accounts and what they carry between devices, against a project answered by the tests.
import { expect, test, type Browser, type Page } from '@playwright/test'
import { FakeProject } from './fakeSupabase'
import { chap, selectQuote, settled } from './reader'

const toAccount = (page: Page) => page.getByRole('link', { name: 'الحساب', exact: true })

async function logIn(page: Page, password = 'right-pass-1') {
  await page.goto('./')
  await page.getByRole('link', { name: 'تسجيل الدخول' }).click()
  await page.getByLabel('البريد الإلكتروني').fill('reader@example.com')
  await page.getByLabel('كلمة المرور').fill(password)
  await page.getByRole('button', { name: 'سجّل الدخول' }).click()
}

async function device(browser: Browser, project: FakeProject) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar', serviceWorkers: 'block' })
  await project.on(context)
  return context.newPage()
}

async function highlight(page: Page) {
  await page.goto('./read/money-and-time')
  await selectQuote(page)
  await page.getByRole('button', { name: 'تمييز بالأصفر' }).click()
  await page.goto('./')
}

/** As when the app is left and opened again after a while */
const comeBack = (page: Page) => page.reload()

test('without an account nothing is sent', async ({ page }) => {
  const project = new FakeProject()
  await project.on(page)
  await highlight(page)
  await expect(page.getByRole('link', { name: 'تسجيل الدخول' })).toBeVisible()
  await page.goto('./account')
  await expect(page).toHaveURL(/\/login$/)
  expect(project.calls).toEqual([])
})

test('an account is made with a good password, and what was read before joins it', async ({ page }) => {
  const project = new FakeProject()
  await project.on(page)
  await highlight(page)
  await page.goto('./login')
  await page.getByRole('link', { name: 'أنشئ حسابًا' }).click()
  await page.getByLabel('الاسم').fill('  ليلى  أحمد ')
  await page.getByLabel('البريد الإلكتروني').fill('taken@example.com')
  await page.getByLabel('كلمة المرور', { exact: true }).fill('short')
  await page.getByRole('button', { name: 'أنشئ الحساب' }).click()
  await expect(page.getByText('أكمل شروط كلمة المرور.')).toBeVisible()
  await expect(page.getByText('وافق على الشروط لتنشئ حسابًا.')).toBeVisible()
  expect(project.calls).toEqual([])

  await page.getByLabel('كلمة المرور', { exact: true }).fill('longer-pass-1')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'أنشئ الحساب' }).click()
  await expect(page.getByText(/يوجد حساب بهذا البريد/)).toBeVisible()
  await page.getByLabel('البريد الإلكتروني').fill('new@example.com')
  await page.getByRole('button', { name: 'أنشئ الحساب' }).click()
  await expect(toAccount(page)).toBeVisible()
  expect(project.bodies.signup.data).toEqual({ name: 'ليلى أحمد' })
  await expect.poll(() => Object.keys(project.rows).sort()).toEqual(expect.arrayContaining(['highlights', 'positions']))
  await toAccount(page).click()
  await expect(page.getByText('كل شيء محفوظ في حسابك.')).toBeVisible()
  await expect(page.getByText('new@example.com')).toBeVisible()
})

test('a wrong password says so, and the right one stays signed in', async ({ page }) => {
  await new FakeProject().on(page)
  await logIn(page, 'wrong')
  await expect(page.getByRole('alert')).toHaveText('البريد وكلمة المرور غير متطابقين.')
  await logIn(page)
  await expect(toAccount(page)).toBeVisible()
  await page.reload()
  await expect(toAccount(page)).toBeVisible()
})

test('two devices: a highlight, a place and a deletion follow the reader, and an added book stays', async ({ browser }) => {
  const project = new FakeProject()
  const phone = await device(browser, project)
  const laptop = await device(browser, project)
  await highlight(phone)
  await phone.goto('./libraries/money')
  await phone.getByRole('button', { name: 'أضف «المال والوقت» إلى الرئيسية' }).click()
  await phone.goto('./')
  await phone.getByRole('button', { name: 'أضف كتابًا' }).click()
  await phone.getByRole('button', { name: 'جرّب ملف Markdown تجريبيًّا' }).click()
  await expect(chap(phone)).toBeVisible()
  await logIn(phone)
  await expect.poll(() => project.rows.highlights?.rev).toBe(1)
  // the added book's place stays on the phone
  expect(Object.keys(project.rows.positions.data)).toEqual(['money-and-time'])

  await logIn(laptop)
  await expect(laptop.locator('.hero h1')).toHaveText('المال والوقت')
  // on the home page there too, and no other
  await expect(laptop.locator('.book')).toHaveCount(1)
  await laptop.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(laptop.locator('.hl-card')).toHaveCount(1)

  // removed on the laptop, it goes on the phone too, and is not brought back
  await laptop.getByRole('button', { name: 'افتح' }).click()
  await laptop.locator('.flow mark.y').click()
  await laptop.getByRole('button', { name: 'إزالة التمييز' }).click()
  await expect.poll(() => Object.keys(project.rows.highlights.data)).toEqual([])
  await comeBack(phone)
  await phone.goto('./?view=highlights')
  await expect(phone.locator('.empty')).toBeVisible()
  expect(Object.keys(project.rows.highlights.data)).toEqual([])
  await phone.goto('./')
  await expect(phone.getByRole('link', { name: /عادات صغيرة للقراءة/ }).first()).toBeVisible()
})

test('when both devices change something at once, both changes are kept', async ({ browser }) => {
  const project = new FakeProject()
  const [one, two] = [await device(browser, project), await device(browser, project)]
  await Promise.all([logIn(one), logIn(two)])
  await Promise.all([expect(toAccount(one)).toBeVisible(), expect(toAccount(two)).toBeVisible()])
  const make = async (page: Page, name: string) => {
    await page.getByRole('tab', { name: 'المكتبات' }).click()
    await page.getByRole('button', { name: 'أنشئ مكتبة' }).click()
    await page.getByLabel('اسم المكتبة').fill(name)
    await page.getByRole('button', { name: 'أنشئ المكتبة' }).click()
  }
  await Promise.all([make(one, 'الأولى'), make(two, 'الثانية')])
  const names = () => Object.values(project.rows.libraries?.data ?? {}).map((l) => (l as { name: string }).name).sort()
  await expect.poll(names, { timeout: 12_000 }).toEqual(['الأولى', 'الثانية'])
})

test('reading on elsewhere is offered in an open book', async ({ browser }) => {
  const project = new FakeProject()
  const page = await device(browser, project)
  await logIn(page)
  await expect(toAccount(page)).toBeVisible()
  await page.goto('./read/money-and-time')
  await expect(chap(page)).toBeVisible()
  await settled(page)
  const first = await chap(page).textContent()
  // places are sent every 20 seconds; a connection that returns sends them at once
  const sync = () => page.evaluate(() => dispatchEvent(new Event('online')))
  await sync()
  await expect.poll(() => project.rows.positions?.rev).toBe(1)
  const place = project.rows.positions.data['money-and-time'] as { ch: number; at: number }
  project.rows.positions = { rev: 2, data: { 'money-and-time': { ...place, ch: 1, off: 0, at: Date.now() + 1000, chTitle: 'الفصل الثاني' } } }
  await sync()
  await page.getByRole('button', { name: 'انتقل إليه' }).click()
  await expect(chap(page)).not.toHaveText(first!)
})

test('a new password: asked for by email, chosen from its link, and changed from the account', async ({ page }) => {
  const project = new FakeProject()
  await project.on(page)
  await page.goto('./login')
  await page.getByRole('link', { name: 'نسيت كلمة المرور؟' }).click()
  await page.getByLabel('البريد الإلكتروني').fill('reader@example.com')
  await page.getByRole('button', { name: 'أرسل الرابط' }).click()
  await expect(page.getByRole('heading', { name: 'راجع بريدك' })).toBeVisible()
  expect(project.calls).toEqual(['POST recover'])

  // a link that ran out
  await page.goto('./new-password#error=access_denied&error_code=otp_expired')
  await expect(page.getByText('لم يعد الرابط صالحًا. اطلب رابطًا جديدًا.')).toBeVisible()

  const s = project.session()
  await page.goto('about:blank')
  await page.goto(`./new-password#access_token=${s.access_token}&refresh_token=fake&expires_in=3600&expires_at=${s.expires_at}&token_type=bearer&type=recovery`)
  await page.getByLabel('كلمة المرور الجديدة').fill('brand-new-1')
  await page.getByLabel('أعد كتابتها').fill('brand-new-2')
  await page.getByRole('button', { name: 'احفظ كلمة المرور' }).click()
  await expect(page.getByText('الكلمتان غير متطابقتين.')).toBeVisible()
  await page.getByLabel('أعد كتابتها').fill('brand-new-1')
  await page.getByRole('button', { name: 'احفظ كلمة المرور' }).click()
  await expect(toAccount(page)).toBeVisible()
  expect(project.bodies.user).toMatchObject({ password: 'brand-new-1' })

  await toAccount(page).click()
  await page.getByRole('link', { name: 'غيّر كلمة المرور' }).click()
  await page.getByLabel('كلمة المرور الجديدة').fill('another-one-1')
  await page.getByLabel('أعد كتابتها').fill('another-one-1')
  await page.getByRole('button', { name: 'احفظ كلمة المرور' }).click()
  await expect(page.getByRole('heading', { name: 'الحساب' })).toBeVisible()
  expect(project.bodies.user).toMatchObject({ password: 'another-one-1' })
})

test('the name changes; signing out is for this app only and keeps what was read', async ({ page }) => {
  const project = new FakeProject()
  await project.on(page)
  await highlight(page)
  await logIn(page)
  await toAccount(page).click()
  await page.getByRole('button', { name: 'غيّر الاسم' }).click()
  await page.getByRole('dialog').getByLabel('الاسم').fill('سلمى')
  await page.getByRole('button', { name: 'احفظ' }).click()
  await expect(page.locator('.facts')).toContainText('سلمى')
  await page.getByRole('button', { name: 'سجّل الخروج' }).click()
  await expect(page.getByRole('link', { name: 'تسجيل الدخول' })).toBeVisible()
  expect(project.calls).toContain('POST logout?scope=local')
  await page.reload()
  await expect(page.getByRole('link', { name: 'تسجيل الدخول' })).toBeVisible()
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.hl-card')).toHaveCount(1)

  // someone else signs in here: they get their own, not what the first one read
  project.user = { ...project.user, id: '22222222-2222-4222-8222-222222222222' }
  project.rows = {}
  await logIn(page)
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.empty')).toBeVisible()
  expect(Object.keys(project.rows.highlights?.data ?? {})).toEqual([])
})

test('deleting the account warns about Zubda and needs the word', async ({ page }) => {
  const project = new FakeProject()
  await project.on(page)
  await highlight(page)
  await logIn(page)
  await toAccount(page).click()
  await page.getByRole('button', { name: 'احذف الحساب' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toContainText('زبدة أيضًا')
  const remove = sheet.getByRole('button', { name: 'احذف الحساب نهائيًّا' })
  await expect(remove).toBeDisabled()
  await sheet.getByLabel(/للتأكيد/).fill('حذف')
  await remove.click()
  await expect(page.getByRole('link', { name: 'تسجيل الدخول' })).toBeVisible()
  expect(project.calls).toContain('POST rpc/delete_my_account')
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.hl-card')).toHaveCount(1)
})

test('without a connection the reader stays signed in, and signing out holds', async ({ page, context }) => {
  await new FakeProject().on(page)
  await logIn(page)
  await expect(toAccount(page)).toBeVisible()
  await toAccount(page).click()
  await expect(page.getByText('كل شيء محفوظ في حسابك.')).toBeVisible()
  await context.setOffline(true)
  await page.unroute('https://fake-project.supabase.co/**')
  await page.getByRole('button', { name: 'سجّل الخروج' }).click()
  await expect(page.getByRole('link', { name: 'تسجيل الدخول' })).toBeVisible({ timeout: 10_000 })
  expect(await page.evaluate(() => localStorage.getItem('safha-auth'))).toBeNull()
})
