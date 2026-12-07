import { nextTimestamp } from './clock'
import type { Recipe } from './types'

export type Meal = 'midi' | 'soir'

export const MEALS: Meal[] = ['midi', 'soir']

export const MEAL_LABELS: Record<Meal, string> = { midi: 'Midi', soir: 'Soir' }

/** Recette placée sur un repas. Horodatée par créneau pour la fusion OneDrive. */
export interface PlannedSlot {
  id: string
  /** Jour local, AAAA-MM-JJ. */
  date: string
  meal: Meal
  recipeId: string
  servings: number
  updatedAt: string
  deletedAt?: string
}

export interface WeekState {
  slots: PlannedSlot[]
}

export const EMPTY_WEEK: WeekState = { slots: [] }

const pad = (n: number) => String(n).padStart(2, '0')

/** Jour local de la date (et non le jour UTC, décalé la nuit). */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Midi local : aucun changement d'heure ne fait changer de jour. */
function toDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(date: string, n: number): string {
  const d = toDate(date)
  d.setDate(d.getDate() + n)
  return localDate(d)
}

/** Lundi de la semaine du jour donné. */
export function weekStart(date: string): string {
  const day = toDate(date).getDay() // 0 = dimanche
  return addDays(date, -((day + 6) % 7))
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

/** Vrai pour une date AAAA-MM-JJ qui existe. */
export function isDate(text: string | null): text is string {
  return !!text && /^\d{4}-\d{2}-\d{2}$/.test(text) && localDate(toDate(text)) === text
}

const fr = (date: string, options: Intl.DateTimeFormatOptions) => toDate(date).toLocaleDateString('fr-FR', options)

/** « lundi 7 décembre » */
export const longDayLabel = (date: string) => fr(date, { weekday: 'long', day: 'numeric', month: 'long' })

/** « Lundi 7 » */
export function dayLabel(date: string): string {
  const text = fr(date, { weekday: 'long', day: 'numeric' })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** « Semaine du 7 décembre » */
export const weekTitle = (start: string) => `Semaine du ${fr(start, { day: 'numeric', month: 'long' })}`

/** Les créneaux plus anciens sont effacés pour de bon, ici et sur OneDrive. */
export const RETENTION_DAYS = 21

export function pruneSlots(slots: PlannedSlot[], today: string): PlannedSlot[] {
  const oldest = addDays(today, -RETENTION_DAYS)
  return slots.filter((s) => s.date >= oldest)
}

export function addSlot(
  state: WeekState,
  slot: Pick<PlannedSlot, 'date' | 'meal' | 'recipeId' | 'servings'>,
  id: string,
  now = Date.now(),
): WeekState {
  return { slots: [...state.slots, { ...slot, id, updatedAt: nextTimestamp(undefined, now) }] }
}

/** Retrait logique : le créneau reste pour que la synchro propage le retrait. */
export function removeSlot(state: WeekState, id: string, now = Date.now()): WeekState {
  return {
    slots: state.slots.map((s) => {
      if (s.id !== id || s.deletedAt) return s
      const at = nextTimestamp(s.updatedAt, now)
      return { ...s, updatedAt: at, deletedAt: at }
    }),
  }
}

/** Créneaux visibles d'un repas : retraits et recettes supprimées exclus. */
export function slotsAt(
  state: WeekState,
  date: string,
  meal: Meal,
  recipes: Map<string, Recipe>,
): { slot: PlannedSlot; recipe: Recipe }[] {
  return state.slots.flatMap((slot) => {
    const recipe = recipes.get(slot.recipeId)
    if (slot.deletedAt || slot.date !== date || slot.meal !== meal || !recipe || recipe.deletedAt) return []
    return [{ slot, recipe }]
  })
}

/** Parts à acheter par recette, d'aujourd'hui (inclus) au dimanche de la semaine. */
export function weekTotals(state: WeekState, start: string, today: string, recipes: Map<string, Recipe>): Map<string, number> {
  const from = today > start ? today : start
  const to = addDays(start, 6)
  const totals = new Map<string, number>()
  for (const s of state.slots) {
    const recipe = recipes.get(s.recipeId)
    if (s.deletedAt || s.date < from || s.date > to || !recipe || recipe.deletedAt) continue
    totals.set(s.recipeId, (totals.get(s.recipeId) ?? 0) + s.servings)
  }
  return totals
}
