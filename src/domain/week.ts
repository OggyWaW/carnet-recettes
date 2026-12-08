import { nextTimestamp } from './clock'
import { MAX_SERVINGS, MIN_SERVINGS } from './servings'
import type { IngredientLine, Recipe } from './types'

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
  /** Ingrédients changés pour ce repas seulement (la recette ne bouge pas), pour `baseServings` parts. */
  ingredients?: IngredientLine[]
  baseServings?: number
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

export function weekDays(start: string, length = 7): string[] {
  return Array.from({ length }, (_, i) => addDays(start, i))
}

/** Nombre de jours affichés par l'onglet Semaine, à partir d'aujourd'hui. */
export const WINDOW_DAYS = 10

/** « 7 → 16 déc. », ou « 28 nov. → 7 déc. » à cheval sur deux mois. */
export function rangeTitle(start: string, length = WINDOW_DAYS): string {
  const end = addDays(start, length - 1)
  const month = (d: string) => fr(d, { month: 'short' })
  const day = (d: string) => fr(d, { day: 'numeric' })
  return month(start) === month(end) ? `${day(start)} → ${day(end)} ${month(end)}` : `${day(start)} ${month(start)} → ${day(end)} ${month(end)}`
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

/** Types de plat dans l'ordre d'un repas. */
export const COURSE_ORDER = ['Apéro', 'Entrée', 'Plat', 'Dessert'] as const

export type Course = (typeof COURSE_ORDER)[number]

/** Type de plat de la recette, d'après ses étiquettes ; null si elle n'en a pas. */
export function courseOf(recipe: Recipe): Course | null {
  return COURSE_ORDER.find((c) => recipe.tags.includes(c)) ?? null
}

/** Rang dans un repas : les recettes sans type passent après le dessert. */
function courseRank(recipe: Recipe): number {
  const course = courseOf(recipe)
  return course ? COURSE_ORDER.indexOf(course) : COURSE_ORDER.length
}

/** Créneaux visibles d'un repas, dans l'ordre du repas : retraits et recettes supprimées exclus. */
export function slotsAt(
  state: WeekState,
  date: string,
  meal: Meal,
  recipes: Map<string, Recipe>,
): { slot: PlannedSlot; recipe: Recipe }[] {
  const items = state.slots.flatMap((slot) => {
    const recipe = recipes.get(slot.recipeId)
    if (slot.deletedAt || slot.date !== date || slot.meal !== meal || !recipe || recipe.deletedAt) return []
    return [{ slot, recipe }]
  })
  // Tri stable : à type égal, l'ordre d'ajout est gardé.
  return items.sort((a, b) => courseRank(a.recipe) - courseRank(b.recipe))
}

/** Nouvelles parts d'un créneau, bornées ; horodaté pour que la synchro garde la dernière modification. */
export function setSlotServings(state: WeekState, id: string, servings: number, now = Date.now()): WeekState {
  const value = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(servings)))
  return {
    slots: state.slots.map((s) => (s.id === id ? { ...s, servings: value, updatedAt: nextTimestamp(s.updatedAt, now) } : s)),
  }
}

/** Recettes planifiées le plus récemment (créneaux retirés compris), sans doublon ni recette supprimée. */
export function recentRecipeIds(state: WeekState, recipes: Map<string, Recipe>, limit = 8): string[] {
  const ids: string[] = []
  const newest = [...state.slots].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
  for (const s of newest) {
    const recipe = recipes.get(s.recipeId)
    if (!recipe || recipe.deletedAt || ids.includes(s.recipeId)) continue
    ids.push(s.recipeId)
    if (ids.length === limit) break
  }
  return ids
}

/** Résumé d'un repas : son plat principal (sinon le premier plat) et le nombre d'autres plats. */
export function mealSummary(items: { recipe: Recipe }[]): { name: string; more: number } | null {
  if (items.length === 0) return null
  const main = items.find((i) => courseOf(i.recipe) === 'Plat') ?? items[0]
  return { name: main.recipe.name, more: items.length - 1 }
}

/** Repas à acheter, d'aujourd'hui (inclus) au dernier des `days` jours affichés. */
function slotsToBuy(state: WeekState, start: string, today: string, recipes: Map<string, Recipe>, days: number): PlannedSlot[] {
  const from = today > start ? today : start
  const to = addDays(start, days - 1)
  return state.slots.filter((s) => {
    const recipe = recipes.get(s.recipeId)
    return !s.deletedAt && s.date >= from && s.date <= to && !!recipe && !recipe.deletedAt
  })
}

const isModified = (s: PlannedSlot) => !!s.ingredients && s.baseServings !== undefined

/** Parts à acheter par recette, repas modifiés à part (voir `modifiedSlots`). */
export function weekTotals(
  state: WeekState,
  start: string,
  today: string,
  recipes: Map<string, Recipe>,
  days = 7,
): Map<string, number> {
  const totals = new Map<string, number>()
  for (const s of slotsToBuy(state, start, today, recipes, days)) {
    if (!isModified(s)) totals.set(s.recipeId, (totals.get(s.recipeId) ?? 0) + s.servings)
  }
  return totals
}

/** Créneaux non modifiés de la même fenêtre, par recette : ceux que comptent les parts de `weekTotals`. */
export function weekSlotIds(state: WeekState, start: string, today: string, recipes: Map<string, Recipe>, days = 7): Map<string, string[]> {
  const ids = new Map<string, string[]>()
  for (const s of slotsToBuy(state, start, today, recipes, days)) {
    if (!isModified(s)) ids.set(s.recipeId, [...(ids.get(s.recipeId) ?? []), s.id])
  }
  return ids
}

/** Repas modifiés de la même fenêtre : chacun part aux Courses avec ses propres ingrédients. */
export function modifiedSlots(state: WeekState, start: string, today: string, recipes: Map<string, Recipe>, days = 7): PlannedSlot[] {
  return slotsToBuy(state, start, today, recipes, days).filter(isModified)
}
