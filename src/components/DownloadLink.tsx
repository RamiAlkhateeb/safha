// A free book to keep: its PDF, which is in public/books. The browser saves it under the book's title.
import type { BookMeta } from '../domain/types'

export const DOWNLOAD = 'حمّل الكتاب PDF'
export const pdfUrl = (id: string) => `${import.meta.env.BASE_URL}books/${id}.pdf`

export function DownloadLink({ book, className }: { book: BookMeta; className: string }) {
  return (
    <a className={className} href={pdfUrl(book.id)} download={`${book.title}.pdf`}>
      {DOWNLOAD}
    </a>
  )
}
