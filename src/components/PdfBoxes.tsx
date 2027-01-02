// Colour over places on a PDF's page (boxes as fractions of the page, left to right), or of the part of it that is shown.
import type { PdfBox } from '../domain/types'

const share = (n: number) => `${(n * 100).toFixed(3)}%`

export function PdfBoxes({ boxes, className, within = [0, 0, 1, 1] }: { boxes: readonly PdfBox[]; className: string; within?: PdfBox }) {
  const [x, y, w, h] = within
  return boxes.map((b, i) => (
    <i key={i} className={className} style={{ insetInlineStart: share((b[0] - x) / w), insetBlockStart: share((b[1] - y) / h), inlineSize: share(b[2] / w), blockSize: share(b[3] / h) }} />
  ))
}
