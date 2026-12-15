// Draws the home-screen icons in public/ from the app's mark: the word صفحة in Amiri on the accent colour, as the
// Logo component shows it. Run it again after the mark or the accent changes: node scripts/icons.mjs
//
//   icon-192.png, icon-512.png    the rounded square, for Android's launcher and installed windows on a computer
//   maskable-512.png              full bleed, with the word inside the middle circle that any launcher shape keeps
//   apple-touch-icon.png          180×180, full bleed: iOS rounds the corners itself and fills transparency with black
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const root = new URL('..', import.meta.url)
const tokens = readFileSync(new URL('src/styles/tokens.css', root), 'utf8')
// the light scheme's values (the first :root block), which the logo has on a phone in light mode
const token = (name) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))[1].trim()
const font = readFileSync(new URL('node_modules/@fontsource/amiri/files/amiri-arabic-700-normal.woff2', root)).toString('base64')

const ICONS = [
  // the logo's corners (11/38 of its side) and its word raised by 2/38; the word is smaller than in the 38 px logo,
  // with room around it as other icons on a home screen have
  { file: 'icon-192.png', size: 192, radius: 0.29, text: 0.34 },
  { file: 'icon-512.png', size: 512, radius: 0.29, text: 0.34 },
  // inside the circle of 80% that a round launcher icon keeps
  { file: 'maskable-512.png', size: 512, radius: 0, text: 0.3 },
  { file: 'apple-touch-icon.png', size: 180, radius: 0, text: 0.34 },
]

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const { file, size, radius, text } of ICONS) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<!doctype html>
    <style>
      @font-face { font-family: Amiri; font-weight: 700; src: url(data:font/woff2;base64,${font}) format('woff2'); }
      html, body { margin: 0; background: transparent; }
      div {
        inline-size: ${size}px; block-size: ${size}px; box-sizing: border-box;
        display: grid; place-items: center; padding-block-end: ${size * (4 / 38)}px;
        border-radius: ${size * radius}px; background: ${token('accent')}; color: ${token('on-accent')};
        font: 700 ${size * text}px/1 Amiri;
      }
    </style>
    <div dir="rtl" lang="ar">صفحة</div>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: new URL(`public/${file}`, root).pathname, omitBackground: true })
  console.log(`public/${file}`)
}
await browser.close()
