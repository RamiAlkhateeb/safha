// The way from a sample to its full book: the shop, in a new tab, so the page being read stays open.
import type { Sample } from '../domain/types'

export const BUY = 'اشترِ الكتاب الكامل'

export function BuyLink({ sample, className }: { sample: Sample; className: string }) {
  return (
    <a className={className} href={sample.shop} target="_blank" rel="noopener">
      {BUY}
    </a>
  )
}
