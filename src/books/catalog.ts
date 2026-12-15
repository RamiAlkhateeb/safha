// The free books that come with the app: public-domain Arabic classics. Each is a Markdown file beside this one
// (format in src/import/markdown.ts), loaded only when opened. To add a book: write <id>.md and add a line here.
//
// For now each file holds selections, typed for development (`excerpt: true`): replace them with full texts checked
// against a reliable edition (Wikisource, or a public-domain printed edition) before a public launch.
import type { BookMeta } from '../domain/types'

export const SEEDS: readonly BookMeta[] = [
  {
    id: 'kalila',
    title: 'كليلة ودمنة',
    author: 'عبد الله بن المقفّع',
    lang: 'ar',
    source: 'seed',
    colors: ['#1f4e45', '#f1e7cf'],
    blurb: 'حكايات على ألسنة الحيوان في الحكمة وتدبير الأمور.',
    excerpt: true,
  },
  {
    id: 'muqaddima',
    title: 'مقدمة ابن خلدون',
    author: 'عبد الرحمن بن خلدون',
    lang: 'ar',
    source: 'seed',
    colors: ['#5a4a1f', '#f5ecd2'],
    blurb: 'في العمران والاجتماع البشري، وأسباب قيام الدول وخرابها.',
    excerpt: true,
  },
  {
    id: 'muallaqat',
    title: 'المعلّقات',
    author: 'شعراء الجاهلية',
    lang: 'ar',
    source: 'seed',
    colors: ['#7a1f1f', '#f8e6d6'],
    blurb: 'أبيات من أشهر قصائد الشعر العربي القديم.',
    excerpt: true,
  },
  {
    id: 'mutanabbi',
    title: 'من شعر المتنبي',
    author: 'أبو الطيّب المتنبي',
    lang: 'ar',
    source: 'seed',
    colors: ['#1f4a5c', '#f4ead9'],
    blurb: 'أبيات من قصائد أبي الطيّب في الحكمة والفخر.',
    excerpt: true,
  },
  {
    id: 'shawqi',
    title: 'من شعر أحمد شوقي',
    author: 'أحمد شوقي',
    lang: 'ar',
    source: 'seed',
    colors: ['#3f3a52', '#ece4d3'],
    blurb: 'أبيات من شعر أمير الشعراء في العلم والأخلاق.',
    excerpt: true,
  },
]

const files = import.meta.glob<string>('./*.md', { query: '?raw', import: 'default' })

export const seedMeta = (id: string): BookMeta | undefined => SEEDS.find((b) => b.id === id)

export async function loadSeedText(id: string): Promise<string | undefined> {
  const load = files[`./${id}.md`]
  return load ? load() : undefined
}
