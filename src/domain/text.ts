import type { Dir } from './types'

const RTL_LANGS = /^(ar|fa|ur|he|yi|ps|ckb|sd|ug|dv)\b/i

export const isRTL = (lang?: string | null): boolean => RTL_LANGS.test(lang ?? '')
export const dirOf = (lang?: string | null): Dir => (isRTL(lang) ? 'rtl' : 'ltr')

export const countWords = (text: string): number => (text.match(/\S+/g) ?? []).length

/** A file with no language tag: Arabic if it holds more Arabic letters than Latin ones in its opening */
export function guessLang(text: string): 'ar' | 'en' {
  const head = text.slice(0, 4000)
  const arabic = (head.match(/\p{Script=Arabic}/gu) ?? []).length
  const latin = (head.match(/[A-Za-z]/g) ?? []).length
  return arabic >= latin ? 'ar' : 'en'
}

/** The first `max` words of a text, on one line */
export function firstWords(text: string, max: number): string {
  return text.replace(/\s+/g, ' ').trim().split(' ').slice(0, max).join(' ')
}
