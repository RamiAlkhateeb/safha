// The daily reading goal in the library: how much was read today, the days in a row, and a sheet to set the goal.
import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { duration } from '../domain/format'
import { GOALS, dayKey, daysBefore, reached, setGoal, streak, streakDays } from '../domain/goal'
import { useAuth } from '../state/auth'
import { readingLogStore } from '../state/goal'
import { useStore } from '../state/persisted'
import { clearToast } from '../state/toast'

const today = (sec: number) => (sec < 1 ? 'لم تقرأ بعد' : duration(Math.floor(sec / 60)))

export function Goal() {
  const log = useStore(readingLogStore)
  const signedIn = useAuth().user != null
  const [open, setOpen] = useState(false)
  // left open overnight, the card moves on to the new day when it is looked at again
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const look = () => !document.hidden && setNow(new Date())
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  const day = log.days[dayKey(now)]
  const sec = day?.sec ?? 0
  const done = reached(day)
  const row = streak(log, now)
  const share = log.goal ? Math.min(1, sec / (log.goal * 60)) : 0
  return (
    <>
      <button
        type="button"
        className="goal"
        onClick={() => {
          clearToast()
          setOpen(true)
        }}
      >
        <span className={`goal-ring${done ? ' done' : ''}`} aria-hidden="true">
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
            <circle cx="22" cy="22" r="19" />
            {share > 0 && <circle className="read" cx="22" cy="22" r="19" pathLength="100" strokeDasharray={`${(share * 100).toFixed(1)} 100`} />}
          </svg>
          <Icon name={done ? 'check' : 'read'} size={18} />
        </span>
        {log.goal ? (
          <span>
            <b>{done ? 'أتممت هدف اليوم' : `اليوم: ${today(sec)} · الهدف: ${duration(log.goal)}`}</b>
            <small>{row ? `أيام متتالية: ${streakDays(row)}` : 'أتمم هدفك اليوم لتبدأ سلسلة أيام متتالية.'}</small>
          </span>
        ) : (
          <span>
            <b>حدّد هدفًا يوميًّا للقراءة</b>
            <small>دقائق قليلة كل يوم تكفي.</small>
          </span>
        )}
      </button>
      {open && (
        <Sheet title="هدف القراءة" onClose={() => setOpen(false)}>
          <ol className="week" aria-label="آخر سبعة أيام">
            {[6, 5, 4, 3, 2, 1, 0].map((n) => {
              const date = daysBefore(now, n)
              const d = log.days[dayKey(date)]
              return (
                <li key={n} className={reached(d) ? 'on' : d?.sec ? 'some' : ''}>
                  <i>{reached(d) && <Icon name="check" size={16} />}</i>
                  <span aria-hidden="true">{date.toLocaleDateString('ar', { weekday: 'narrow' })}</span>
                  <span className="sr">
                    {date.toLocaleDateString('ar', { weekday: 'long' })}: {today(d?.sec ?? 0)}
                  </span>
                </li>
              )
            })}
          </ol>
          <div className="goals" role="group" aria-label="دقائق كل يوم">
            {[...GOALS, 0].map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={log.goal === g}
                onClick={() => {
                  readingLogStore.update((l) => setGoal(l, new Date(), g))
                  setOpen(false)
                }}
              >
                {g ? duration(g) : 'بلا هدف'}
              </button>
            ))}
          </div>
          <p className="fine">يُحسب الوقت والكتاب مفتوح أمامك أو يُقرأ لك، {signedIn ? 'ويُحفظ في حسابك' : 'ويبقى على هذا الجهاز'}.</p>
        </Sheet>
      )}
    </>
  )
}
