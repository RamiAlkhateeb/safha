// The ready-made libraries: the free books (seeds.ts) by subject. To add one, write a line here; a book can be in several.
import type { Library } from '../domain/libraries'

export const READY_LIBRARIES: readonly Library[] = [
  { id: 'poetry', name: 'ديوان العرب', note: 'من المعلّقات إلى أمير الشعراء.', books: ['muallaqat', 'mutanabbi', 'shawqi'] },
  { id: 'wisdom', name: 'الحكمة والفكر', note: 'حكايات وتأمّلات في الناس والدول.', books: ['kalila', 'muqaddima'] },
  { id: 'money', name: 'المال والاستثمار', note: 'مبادئ تبدأ بها خطتك.', books: ['investing', 'start-investing', 'money-and-time', 'stocks-and-companies', 'risk-and-portfolios'] },
  { id: 'accounting', name: 'المحاسبة', note: 'لغة الأعمال بكلمات بسيطة.', books: ['accounting-basics', 'behind-the-numbers'] },
]
