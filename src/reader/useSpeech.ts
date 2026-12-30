// Reads the open book aloud with the device's own voice, from the page on screen: marks the piece being said, turns the
// pages after it and goes on into the next chapter. When the reader goes to another page, it goes on from there.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { pickVoice, pieces, type Piece } from '../domain/speech'
import { prefsStore } from '../state/reading'
import { toast } from '../state/toast'
import type { Paginator } from './engine'

export const canSpeak = 'speechSynthesis' in window

/** The name of the mark on the piece being said (::highlight in reader.css) */
const MARK = 'spoken'

export function useSpeech({
  engine,
  lang,
  chapter,
  nextChapter,
}: {
  engine: RefObject<Paginator | null>
  lang: string
  /** The chapter that is laid out now */
  chapter: () => number
  /** Opens the next chapter; false when this is the last */
  nextChapter: () => boolean
}) {
  const [state, setState] = useState<'off' | 'playing' | 'paused'>('off')
  const now = useRef({ state: 'off' as 'off' | 'playing' | 'paused', list: [] as Piece[], text: '', at: 0, ch: -1, turn: 0, own: false })
  const later = useRef<ReturnType<typeof setTimeout>>(undefined)

  const set = useCallback((s: 'off' | 'playing' | 'paused') => {
    now.current.state = s
    setState(s)
  }, [])

  const silence = useCallback(() => {
    // what is being said now ends with an event: a new turn makes it be ignored
    now.current.turn++
    clearTimeout(later.current)
    if (canSpeak) speechSynthesis.cancel()
  }, [])

  const stop = useCallback(() => {
    silence()
    CSS.highlights?.delete(MARK)
    set('off')
  }, [silence, set])

  const show = useCallback(
    (off: number) => {
      now.current.own = true
      engine.current?.show(off)
      now.current.own = false
    },
    [engine],
  )

  const say = useCallback(
    (i: number) => {
      const n = now.current
      silence()
      n.at = Math.max(0, i)
      const piece = n.list[n.at]
      if (!piece) {
        if (!nextChapter()) {
          stop()
          toast('انتهى النص')
        }
        return // the next chapter goes on once it is laid out (moved)
      }
      const turn = n.turn
      const range = engine.current?.range(piece.s, piece.e)
      if (range && CSS.highlights) CSS.highlights.set(MARK, new Highlight(range))
      show(piece.s)
      // one space for each, so places in what is said are places in the chapter
      const u = new SpeechSynthesisUtterance(n.text.slice(piece.s, piece.e).replace(/\s/g, ' '))
      const voice = pickVoice(speechSynthesis.getVoices(), lang)
      if (voice) u.voice = voice
      u.lang = voice?.lang ?? lang
      u.rate = prefsStore.get().rate
      u.onboundary = (e) => {
        if (turn === n.turn) show(piece.s + e.charIndex)
      }
      u.onend = () => {
        if (turn === n.turn) say(n.at + 1)
      }
      u.onerror = () => {
        if (turn !== n.turn) return
        stop()
        toast('توقّفت القراءة بالصوت. حاول مرة أخرى.')
      }
      speechSynthesis.speak(u)
    },
    [engine, lang, nextChapter, show, silence, stop],
  )

  /** Goes on from the first words on screen */
  const fromHere = useCallback(() => {
    const e = engine.current
    if (!e) return
    const n = now.current
    const { text, breaks, end } = e.spoken()
    n.text = text
    n.list = pieces(text, breaks, e.off, end)
    n.ch = chapter()
    if (n.state === 'playing') say(0)
    else n.at = 0
  }, [engine, chapter, say])

  const start = () => {
    const voices = speechSynthesis.getVoices()
    // some phones list no voices, and still have one
    if (voices.length && !pickVoice(voices, lang))
      return toast('لا يوجد على هذا الجهاز صوت يقرأ لغة هذا الكتاب. أضفه من إعدادات الجهاز، ثم حاول مرة أخرى.', 6000)
    set('playing')
    fromHere()
  }

  /** Pausing stops the voice and going on repeats the piece: on Android a paused voice does not go on */
  const toggle = () => {
    if (now.current.state === 'playing') {
      silence()
      set('paused')
    } else {
      set('playing')
      say(now.current.at)
    }
  }

  const skip = (d: 1 | -1) => {
    if (now.current.state !== 'playing') set('playing')
    say(now.current.at + d)
  }

  /** After the speed changes: the piece is said again at the new one */
  const again = () => {
    if (now.current.state === 'playing') say(now.current.at)
  }

  /** Call after every layout and page turn */
  const moved = useCallback(() => {
    const n = now.current
    const e = engine.current
    if (n.state === 'off' || n.own || !e) return
    if (chapter() === n.ch) {
      const p = n.list[n.at]
      if (p && (e.isOnScreen(p.s) || e.isOnScreen(p.e - 1))) return
    }
    silence()
    // a few quick turns, or a finger on the slider, settle first
    later.current = setTimeout(fromHere, 350)
  }, [engine, chapter, silence, fromHere])

  useEffect(() => {
    if (!canSpeak) return
    speechSynthesis.getVoices() // starts loading them
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      silence()
      CSS.highlights?.delete(MARK)
    }
  }, [stop, silence])

  // the voice stops when the screen goes off, so it stays on meanwhile
  useEffect(() => {
    if (state !== 'playing' || !navigator.wakeLock) return
    let lock: WakeLockSentinel | undefined
    let over = false
    navigator.wakeLock.request('screen').then(
      (l) => {
        if (over) void l.release()
        else lock = l
      },
      () => {},
    )
    return () => {
      over = true
      void lock?.release()
    }
  }, [state])

  const playing = useCallback(() => now.current.state === 'playing', [])
  return { state, start, stop, toggle, skip, again, moved, playing }
}
