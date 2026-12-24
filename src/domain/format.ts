// Numbers and durations in Arabic. Digits are Arabic-Indic (٠١٢٣), as in printed Arabic books and Arabic Kindle.

const nf = new Intl.NumberFormat('ar-u-nu-arab')

export const num = (n: number): string => nf.format(n)

/** 0.123 → "١٢٪" */
export const percent = (fraction: number): string => `${num(Math.round(Math.min(1, Math.max(0, fraction)) * 100))}٪`

/**
 * A count with its Arabic noun: 1 → the noun alone, 2 → the dual, 3–10 → number + plural, 11 and up → number + singular.
 * Forms are [singular, dual, plural], e.g. ['دقيقة', 'دقيقتان', 'دقائق'], and a fourth for 11 and up where it is written
 * differently from the singular ('يومًا').
 */
export function counted(n: number, [one, two, few, many = one]: readonly [string, string, string, string?]): string {
  if (n === 1) return one
  if (n === 2) return two
  if (n >= 3 && n <= 10) return `${num(n)} ${few}`
  return `${num(n)} ${many}`
}

const MINUTE = ['دقيقة', 'دقيقتان', 'دقائق'] as const
const HOUR = ['ساعة', 'ساعتان', 'ساعات'] as const

/** Reading time: "أقل من دقيقة", "٤ دقائق", "ساعة و٢٠ دقيقة" */
export function duration(minutes: number): string {
  const total = Math.round(minutes)
  if (total < 1) return 'أقل من دقيقة'
  if (total < 60) return counted(total, MINUTE)
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${counted(h, HOUR)} و${counted(m, MINUTE)}` : counted(h, HOUR)
}

export const pageOf = (page: number, pages: number): string => `صفحة ${num(page)} من ${num(pages)}`
