import type { Recipe } from './types'

export function totalMinutes(r: Pick<Recipe, 'prepMin' | 'cookMin' | 'restMin'>): number {
  return r.prepMin + r.cookMin + r.restMin
}

/** « 35 min », « 1 h », « 1 h 50 ». */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}
