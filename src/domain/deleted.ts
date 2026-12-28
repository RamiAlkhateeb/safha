// Deleting books. Added books that were deleted stay in a list for a while, so a mistake can be put right after Undo has
// gone.
import { counted } from './format'

/** The confirming button comes up under the finger: a tap this soon (ms) is the end of a double tap, not an answer */
export const TOO_SOON = 500

export const KEEP_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

/** Whole days until a book deleted at `at` is erased, counting the one that has begun: 30 at first, 0 when it is time */
export const daysLeft = (at: number, now: number): number => Math.max(0, Math.min(KEEP_DAYS, Math.ceil((at + KEEP_DAYS * DAY - now) / DAY)))

/** After "بعد": "يوم", "يومين", "٣ أيام", "٣٠ يومًا" */
export const days = (n: number): string => counted(n, ['يوم', 'يومين', 'أيام', 'يومًا'])
