// PDF → a book that keeps its own pages, drawn by PDF.js. The text is not taken out to be set again like an EPUB's: in
// Arabic files it often comes out in the wrong order, and a scanned book has none. Where its letters are is read for
// highlights. The file is only drawn: its forms' scripts are never run (PDF.js runs them only with its sandbox, which is
// not here).
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { goodTitle, type PdfEntry } from '../domain/pdf'
import { passageOf, type PdfLetter } from '../domain/pdfWords'
import { guessLang } from '../domain/text'
import type { PdfBox } from '../domain/types'
import { ImportError } from './error'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

export type PdfDoc = pdfjs.PDFDocumentProxy

/** Opens a file; `close` stops it and frees its memory. The bytes are copied, as PDF.js takes what it is given */
export function openPdf(data: ArrayBuffer): { doc: Promise<PdfDoc>; close: () => void } {
  const task = pdfjs.getDocument({
    data: new Uint8Array(data.slice(0)),
    // the decoders of scanned pages (pdfDecoders in vite.config.ts)
    wasmUrl: new URL(`${import.meta.env.BASE_URL}pdf/`, location.href).href,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  })
  return { doc: task.promise, close: () => void task.destroy().catch(() => {}) }
}

/** Draws a page `dots` wide on a canvas of its own */
export function drawPage(doc: PdfDoc, index: number, dots: number): { done: Promise<HTMLCanvasElement>; cancel: () => void } {
  let cancelled = false
  let task: pdfjs.RenderTask | undefined
  const done = (async () => {
    const page = await doc.getPage(index + 1)
    if (cancelled) throw new Error('cancelled')
    const viewport = page.getViewport({ scale: dots / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.max(1, Math.round(viewport.height))
    task = page.render({ canvas, viewport })
    await task.promise
    return canvas
  })()
  return {
    done,
    cancel: () => {
      cancelled = true
      task?.cancel()
    },
  }
}

export async function pageSize(doc: PdfDoc, index: number) {
  const { width, height } = (await doc.getPage(index + 1)).getViewport({ scale: 1 })
  return { w: width, h: height }
}

/** Draws the part of a page that shows a highlight, its letters as large as a list's */
export async function drawPassage(doc: PdfDoc, index: number, boxes: readonly PdfBox[], density: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(index + 1)
  const { width, height } = page.getViewport({ scale: 1 })
  const [x, y, w, h] = passageOf(boxes)
  const scale = Math.min((34 * density) / (boxes[0][3] * height), 1600 / (w * width))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * width * scale))
  canvas.height = Math.max(1, Math.round(h * height * scale))
  await page.render({ canvas, viewport: page.getViewport({ scale, offsetX: -x * width * scale, offsetY: -y * height * scale }) }).promise
  return canvas
}

/** Lets go of what drawing a page took; it is read again if it is needed */
export const releasePage = (doc: PdfDoc, index: number) =>
  void doc.getPage(index + 1).then((page) => page.cleanup()).catch(() => {})

/**
 * Every letter on a page and where it is, in the order the file draws them. They are followed through the page's drawing
 * steps, as its text alone comes without the letters' places, and Arabic in it often in the wrong order
 */
export async function readLetters(doc: PdfDoc, index: number): Promise<PdfLetter[]> {
  const page = await doc.getPage(index + 1)
  const { items, styles } = await page.getTextContent()
  // a scanned page: its steps hold large pictures, for nothing
  if (!items.length) return []
  const { fnArray, argsArray } = await page.getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE })
  type Font = { fontMatrix?: number[]; vertical?: boolean }
  const fontOf = (id: string) => new Promise<Font>((resolve, reject) => void page.commonObjs.get(id, resolve, reject))
  const { OPS, Util } = pdfjs
  const SAME = [1, 0, 0, 1, 0, 0]
  const start = {
    page: page.getViewport({ scale: 1 }).transform as number[],
    text: SAME,
    x: 0,
    y: 0,
    lineX: 0,
    lineY: 0,
    spacing: 0,
    wordSpacing: 0,
    stretch: 1,
    leading: 0,
    rise: 0,
    font: null as Font | null,
    size: 0,
    up: 0,
    down: 0,
  }
  let at = start
  const kept: (typeof start)[] = []
  const setFont = async (id: string, size: number) => {
    const style = styles[id]
    at.font = await fontOf(id)
    at.size = size
    // some fonts say nothing of their height, or say too much
    at.up = Math.min(1.1, Math.max(0.75, style?.ascent || 0.85))
    at.down = Math.min(0.5, Math.max(0.25, -style?.descent || 0.3))
  }
  const move = (x: number, y: number) => {
    at.x = at.lineX += x
    at.y = at.lineY += y
  }
  const out: PdfLetter[] = []
  // a font's space is always as wide: see below
  const spaces = new Map<Font, Map<number, PdfLetter[]>>()
  for (let i = 0; i < fnArray.length; i++) {
    const a = argsArray[i]
    switch (fnArray[i]) {
      case OPS.save:
      case OPS.beginGroup:
        kept.push({ ...at })
        break
      case OPS.paintFormXObjectBegin:
        kept.push({ ...at })
        if (a[0]) at.page = Util.transform(at.page, a[0])
        break
      case OPS.restore:
      case OPS.endGroup:
      case OPS.paintFormXObjectEnd:
        at = kept.pop() ?? at
        break
      case OPS.transform:
        at.page = Util.transform(at.page, a)
        break
      case OPS.beginText:
      case OPS.setTextMatrix:
        at.text = fnArray[i] === OPS.beginText ? SAME : a[0]
        at.x = at.y = at.lineX = at.lineY = 0
        break
      case OPS.setCharSpacing:
        at.spacing = a[0]
        break
      case OPS.setWordSpacing:
        at.wordSpacing = a[0]
        break
      case OPS.setHScale:
        at.stretch = a[0] / 100
        break
      case OPS.setLeading:
        at.leading = -a[0]
        break
      case OPS.setTextRise:
        at.rise = a[0]
        break
      case OPS.setFont:
        await setFont(a[0], a[1])
        break
      case OPS.setGState:
        for (const [key, value] of a[0]) if (key === 'Font') await setFont(value[0], value[1])
        break
      case OPS.moveText:
        move(a[0], a[1])
        break
      case OPS.setLeadingMoveText:
        at.leading = a[1]
        move(a[0], a[1])
        break
      case OPS.nextLine:
        move(0, at.leading)
        break
      case OPS.showText: {
        if (!at.font) break
        const m = Util.transform(at.page, at.text)
        const size = Math.abs(at.size) * Math.hypot(m[2], m[3])
        const em = (at.font.fontMatrix?.[0] ?? 0.001) * at.size
        // text written up the side of a page, or from top to bottom, is not taken
        const level = !at.font.vertical && Math.abs(m[1]) < 0.05 * Math.abs(m[0])
        let x = at.x
        for (const g of a[0] as (number | { unicode: string; width: number; isSpace: boolean })[]) {
          if (typeof g === 'number') {
            x -= ((g * at.size) / 1000) * at.stretch
            continue
          }
          const end = x + g.width * em * at.stretch
          const [from, to] = [x, end].map((v) => m[0] * v + m[2] * (at.y + at.rise) + m[4])
          const y = m[1] * x + m[3] * (at.y + at.rise) + m[5]
          if (level && g.unicode) {
            const letter = { t: g.unicode, x0: Math.min(from, to), x1: Math.max(from, to), y, size, up: at.up * size, down: at.down * size }
            out.push(letter)
            if (g.unicode === ' ') {
              if (!spaces.has(at.font)) spaces.set(at.font, new Map())
              const widths = spaces.get(at.font)!
              if (!widths.has(g.width)) widths.set(g.width, [])
              widths.get(g.width)!.push(letter)
            }
          }
          x = end + (at.spacing + (g.isSpace ? at.wordSpacing : 0)) * at.stretch
        }
        at.x = x
      }
    }
  }
  // Some files call letters spaces by mistake, which would break their words. Of the spaces in a font, those as wide as
  // most are spaces; the others are letters without a name, unless they are very few (Word has some narrower ones)
  for (const widths of spaces.values()) {
    const [most, ...others] = [...widths.values()].sort((a, b) => b.length - a.length)
    const odd = others.flat()
    if (odd.length > 0.05 * (most.length + odd.length)) for (const letter of odd) letter.t = '\ufffd'
  }
  return out
}

/** The file's contents list, as flat lines; lines that lead nowhere in the file are left out */
async function readToc(doc: PdfDoc): Promise<PdfEntry[]> {
  const out: PdfEntry[] = []
  type Items = NonNullable<Awaited<ReturnType<PdfDoc['getOutline']>>>
  const walk = async (items: Items, level: number) => {
    for (const item of items) {
      if (out.length >= 1000) return
      try {
        const dest = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest
        const to: unknown = dest?.[0]
        const page = typeof to === 'number' ? to : to ? await doc.getPageIndex(to as Parameters<PdfDoc['getPageIndex']>[0]) : -1
        const title = item.title.replace(/\s+/g, ' ').trim()
        if (title && page >= 0 && page < doc.numPages) out.push({ title, page, level })
      } catch {
        // a broken link: its parts may still be good
      }
      if (level < 2) await walk(item.items, level + 1)
    }
  }
  await walk((await doc.getOutline().catch(() => null)) ?? [], 0)
  return out
}

/** The language of the text in the first pages. A scanned book has none: taken as Arabic, unless the file says otherwise */
async function readLang(doc: PdfDoc, said: string): Promise<string> {
  let text = ''
  for (let i = 1; i <= Math.min(12, doc.numPages) && text.length < 2000; i++) {
    const content = await doc.getPage(i).then((p) => p.getTextContent()).catch(() => null)
    text += content?.items.map((x) => ('str' in x ? x.str : '')).join(' ').trim() ?? ''
  }
  if (/\p{L}{2}/u.test(text)) return guessLang(text)
  return /^[a-z]{2,3}\b/i.test(said) ? said : 'ar'
}

async function readCover(doc: PdfDoc): Promise<string | null> {
  try {
    return (await drawPage(doc, 0, 420).done).toDataURL('image/jpeg', 0.8)
  } catch {
    return null
  }
}

export async function parsePdf(data: ArrayBuffer, fallbackTitle: string) {
  // the mark can come a little after the start
  if (!new TextDecoder('latin1').decode(data.slice(0, 1024)).includes('%PDF-')) throw new ImportError('هذا ليس ملف PDF صالحًا.')
  const { doc: opening, close } = openPdf(data)
  try {
    const doc = await opening.catch((e: Error) => {
      if (e.name === 'PasswordException') throw new ImportError('هذا الملف محميّ بكلمة مرور، فلا يمكن فتحه هنا.')
      if (e.name === 'InvalidPDFException') throw new ImportError('ملف PDF هذا تالف أو غير مكتمل.')
      throw e
    })
    const info = (await doc.getMetadata().catch(() => null))?.info as Record<string, unknown> | undefined
    const word = (key: string) => (typeof info?.[key] === 'string' ? info[key].trim() : '')
    const title = word('Title')
    return {
      title: goodTitle(title) ? title : fallbackTitle,
      author: word('Author'),
      lang: await readLang(doc, word('Language')),
      pages: doc.numPages,
      toc: await readToc(doc),
      cover: await readCover(doc),
    }
  } finally {
    close()
  }
}
