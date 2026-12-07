import { useCallback, useEffect, useRef, useState } from 'react'

interface TimerState {
  /** Fin prévue (ms epoch) quand le minuteur tourne. */
  endAt?: number
  /** Temps restant (ms) quand il est en pause. */
  left: number
}

export interface TimerView {
  remaining: number
  running: boolean
  done: boolean
}

/**
 * Un minuteur par étape, indépendants : ils continuent de tourner quand on change d'étape.
 * Basé sur l'heure de fin, pas sur un compteur : reste juste si l'onglet est mis en veille.
 * @param durations durée en secondes par étape (undefined : pas de minuteur)
 * @param onDone appelé une fois quand un minuteur arrive à zéro
 */
export function useTimers(durations: (number | undefined)[], onDone: (index: number) => void) {
  const [timers, setTimers] = useState<Record<number, TimerState>>({})
  const [now, setNow] = useState(() => Date.now())
  const timersRef = useRef(timers)
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    timersRef.current = timers
    onDoneRef.current = onDone
  })

  const runningIndexes = Object.entries(timers)
    .filter(([, t]) => t.endAt !== undefined)
    .map(([k]) => Number(k))
    .sort((a, b) => a - b)
  const anyRunning = runningIndexes.length > 0

  useEffect(() => {
    if (!anyRunning) return
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      const finished = Object.entries(timersRef.current)
        .filter(([, v]) => v.endAt !== undefined && v.endAt <= t)
        .map(([k]) => Number(k))
      if (finished.length === 0) return
      setTimers((prev) => {
        const next = { ...prev }
        for (const k of finished) next[k] = { left: 0 }
        return next
      })
      finished.forEach((k) => onDoneRef.current(k))
    }, 250)
    return () => clearInterval(id)
  }, [anyRunning])

  const fullMs = useCallback((i: number) => (durations[i] ?? 0) * 1000, [durations])

  const get = (i: number): TimerView => {
    const t = timers[i] ?? { left: fullMs(i) }
    const ms = t.endAt !== undefined ? Math.max(0, t.endAt - now) : t.left
    return { remaining: Math.ceil(ms / 1000), running: t.endAt !== undefined && ms > 0, done: ms === 0 && timers[i] !== undefined }
  }

  const start = (i: number) => {
    const t0 = Date.now()
    setNow(t0)
    setTimers((prev) => {
      const cur = prev[i] ?? { left: fullMs(i) }
      if (cur.endAt !== undefined) return prev
      const left = cur.left > 0 ? cur.left : fullMs(i)
      return { ...prev, [i]: { endAt: t0 + left, left } }
    })
  }

  const pause = (i: number) => {
    const t0 = Date.now()
    setNow(t0)
    setTimers((prev) => {
      const cur = prev[i]
      if (!cur || cur.endAt === undefined) return prev
      return { ...prev, [i]: { left: Math.max(0, cur.endAt - t0) } }
    })
  }

  const reset = (i: number) =>
    setTimers((prev) => {
      const next = { ...prev }
      delete next[i]
      return next
    })

  return { get, start, pause, reset, runningIndexes }
}
