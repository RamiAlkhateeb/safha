// The ready-made libraries: the free books (seeds.ts) by subject. To add one, write a line here; a book can be in several,
// and has to be in one: this is where readers find it.
import type { Library } from '../domain/libraries'

export const READY_LIBRARIES: readonly Library[] = [
  { id: 'money', name: 'المال والاستثمار', note: 'مبادئ تبدأ بها خطتك.', books: ['start-investing', 'money-and-time', 'stocks-and-companies', 'risk-and-portfolios'] },
  { id: 'accounting', name: 'المحاسبة', note: 'لغة الأعمال بكلمات بسيطة.', books: ['accounting-basics', 'behind-the-numbers'] },
]
