// The free books that come with the app, as the library lists them; each one's text is a Markdown file beside this one
// (format in src/import/markdown.ts). To add a book: write <id>.md and add a line here. Only data here: the build reads
// this list too (vite.config.ts), to give every book an address of its own.
//
// Two kinds:
// - A sample (`sample`): the first chapters of a book that is sold. This repository is public, so ONLY the free chapters
//   may ever be in it: never the text of the others.
// - Public-domain Arabic classics. For now each file holds selections, typed for development (`excerpt: true`): replace
//   them with full texts checked against a reliable edition (Wikisource, or a public-domain printed edition) before a
//   public launch.
import type { BookMeta } from '../domain/types.ts'

/** Where the full books are sold. Once a book has a product page of its own, give its sample that address instead */
export const SHOP = 'https://payhip.com/ramialkhateeb'

export const SEEDS: readonly BookMeta[] = [
  {
    id: 'investing',
    title: 'أساسيات الاستثمار',
    author: 'زبدة',
    lang: 'ar',
    source: 'seed',
    colors: ['#293681', '#d0e7e6'],
    blurb: 'كيف يعمل الاستثمار، من المبادئ الأولى إلى خطة خاصة بك.',
    sample: {
      free: 'أول فصلين',
      rest: [
        'الفصل الثالث: التنويع والتكاليف والسلوك',
        'الفصل الرابع: قراءة الشركة، أساسيات التقييم',
        'الفصل الخامس: التقاعد والحسابات ذات المزايا الضريبية',
        'الفصل السادس: بناء خطتك الاستثمارية',
      ],
      shop: SHOP,
    },
  },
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
