// The free books (listed in seeds.ts): finds one, and loads its text, and a sample's pictures, only when it is opened.
import type { BookMeta } from '../domain/types'
import { SEEDS } from './seeds'

export { SEEDS }

const files = import.meta.glob<string>('./*.md', { query: '?raw', import: 'default' })
/** Pictures of a book, <id>/<name>.webp, as data: URLs: the only pictures the sanitiser lets through (sanitize.ts) */
const pictures = import.meta.glob<string>('./*/*.webp', { query: '?inline', import: 'default' })

export const seedMeta = (id: string): BookMeta | undefined => SEEDS.find((b) => b.id === id)

export async function loadSeedText(id: string): Promise<string | undefined> {
  const load = files[`./${id}.md`]
  if (!load) return undefined
  const own = Object.keys(pictures).filter((path) => path.startsWith(`./${id}/`))
  const [text, ...urls] = await Promise.all([load(), ...own.map((path) => pictures[path]())])
  return own.reduce((t, path, i) => t.replaceAll(`src="${path.slice(id.length + 3)}"`, `src="${urls[i]}"`), text)
}
