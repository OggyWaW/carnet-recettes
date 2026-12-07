import type { Recipe } from './types'

export function totalMinutes(r: Pick<Recipe, 'prepMin' | 'cookMin' | 'restMin'>): number {
  return r.prepMin + r.cookMin + r.restMin
}

/** Affichage de minuteur : « 05:00 », « 1:05:00 ». */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec))
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** « 35 min », « 1 h », « 1 h 50 ». */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}
