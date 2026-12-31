// PDF → a book that keeps its own pages, drawn by PDF.js. The text is not taken out to be set again like an EPUB's: in
// Arabic files it often comes out in the wrong order, and a scanned book has none. The file is only drawn: its forms'
// scripts are never run (PDF.js runs them only with its sandbox, which is not here).
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { goodTitle, type PdfEntry } from '../domain/pdf'
import { guessLang } from '../domain/text'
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
