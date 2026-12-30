// Draws a quote as a picture, in the colours of its book's cover. All in the browser: nothing is sent anywhere.
import { coverColors } from '../domain/cover'
import { fit } from '../domain/quote'
import { dirOf } from '../domain/text'
import type { BookMeta } from '../domain/types'

export const QUOTE_SIZE = { width: 1080, height: 1350 }
const SIDE = 110

/** `light`: the cover's colours the other way round */
export async function drawQuote(text: string, book: BookMeta, light: boolean): Promise<Blob> {
  const { width, height } = QUOTE_SIZE
  const [cloth, letter] = book.colors ?? coverColors(book.title)
  const [paper, ink] = light ? [letter, cloth] : [cloth, letter]
  const dir = dirOf(book.lang)
  const family = "'Amiri', 'Literata', serif"
  const quote = dir === 'rtl' ? `«${text}»` : `“${text}”`
  const from = [book.title, book.author].filter(Boolean).join(' · ')
  // a canvas draws with whatever font is there at the moment: these must have come first
  await Promise.all([document.fonts.load(`400 60px ${family}`, quote), document.fonts.load(`700 60px ${family}`, `${from}صفحة`)]).catch(() => {})

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  c.fillStyle = paper
  c.fillRect(0, 0, width, height)
  c.fillStyle = ink
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.direction = dir

  const box = { width: width - SIDE * 2, height: height - 460 }
  const leading = 1.75
  c.font = `400 100px ${family}`
  const { size, lines } = fit(quote, box, { max: 84, min: 34, leading }, (t) => c.measureText(t).width / 100)
  c.font = `400 ${size}px ${family}`
  const line = size * leading
  const top = 130 + (box.height - lines.length * line) / 2
  lines.forEach((l, i) => c.fillText(l, width / 2, top + line * (i + 0.5)))

  c.fillRect(width / 2 - 60, height - 270, 120, 3)
  c.font = `700 100px ${family}`
  const name = fit(from, { width: box.width, height: 60 }, { max: 42, min: 28, leading: 1.4 }, (t) => c.measureText(t).width / 100)
  c.font = `700 ${name.size}px ${family}`
  c.fillText(name.lines[0], width / 2, height - 205)
  c.direction = 'rtl'
  c.globalAlpha = 0.75
  c.font = `700 34px ${family}`
  c.fillText('صفحة', width / 2, height - 105)

  // not toBlob: Chromium leaves it for when the page is idle, and the picture could take almost 7 seconds to come
  const [head, data] = canvas.toDataURL('image/png').split(',')
  if (!head.startsWith('data:image/png') || !data) throw new Error('no picture')
  return new Blob([Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))], { type: 'image/png' })
}
