import { computeNutrition } from './nutrition'
import type { Food, Recipe } from './types'
import type { WeekState } from './week'

/** Moments d'une journée : Midi et Soir reprennent le planning. */
export type Moment = 'petit-dej' | 'midi' | 'soir' | 'en-cas'

export const MOMENTS: Moment[] = ['petit-dej', 'midi', 'soir', 'en-cas']

export const MOMENT_LABELS: Record<Moment, string> = { 'petit-dej': 'Petit-déj', midi: 'Midi', soir: 'Soir', 'en-cas': 'En-cas' }

/** Parts mangées proposées ; 0 = pas mangé. */
export const PORTION_CHOICES = [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6]

/**
 * Horodatage d'une ligne recopiée du planning : plus ancien que toute vraie modification,
 * qui gagne donc toujours à la fusion ; deux appareils qui recopient le même repas écrivent la même ligne.
 */
export const COPY_STAMP = '1970-01-01T00:00:00.000Z'

/** Valeurs d'une part ; seules les kcal sont obligatoires pour une saisie à la main. */
export interface PortionValues {
  kcal: number
  protein?: number
  carbs?: number
  fat?: number
}

export interface JournalEntry {
  id: string
  /** Jour local, AAAA-MM-JJ. */
  date: string
  moment: Moment
  /** Lien avec un créneau du planning ; l'id de la ligne est alors `slot:<slotId>`. */
  slotId?: string
  recipeId?: string
  name: string
  /** Ma part ; 0 = pas mangé. */
  portions: number
  /** Absent tant que la ligne suit la recette en direct. */
  perPortion?: PortionValues
  /** Calcul Ciqual partiel au moment où la ligne a été figée. */
  incomplete?: boolean
  updatedAt: string
  deletedAt?: string
}

/** Une pesée par jour : l'id est la date. */
export interface WeightEntry {
  id: string
  date: string
  kg: number
  updatedAt: string
  deletedAt?: string
}

export type Activity = 'sedentaire' | 'legere' | 'moderee' | 'active' | 'tres-active'

export interface Profile {
  heightCm?: number
  birthYear?: number
  sex?: 'homme' | 'femme'
  activity?: Activity
  goal: 'garder' | 'perdre-un-peu'
  kcalTarget: { mode: 'calc' | 'perso' | 'off'; value?: number }
  macroTargets?: { protein?: number; carbs?: number; fat?: number }
  updatedAt: string
}

export interface TrackingState {
  profile?: Profile
  weights: WeightEntry[]
  entries: JournalEntry[]
}

export const EMPTY_TRACKING: TrackingState = { weights: [], entries: [] }

export const slotEntryId = (slotId: string) => `slot:${slotId}`

/** Une ligne affichée dans la Journée ; les valeurs sont déjà multipliées par la part. */
export interface DayLine {
  id: string
  moment: Moment
  name: string
  portions: number
  slotId?: string
  recipeId?: string
  manual: boolean
  /** undefined = inconnu (recette disparue sans valeurs enregistrées). */
  kcal?: number
  protein?: number
  carbs?: number
  fat?: number
  incomplete: boolean
}

/** Valeurs d'une part d'une recette, ou undefined si on ne peut pas les calculer. */
function liveValues(recipe: Recipe | undefined, foods: Map<string, Food> | undefined) {
  if (!recipe || recipe.deletedAt || !foods) return undefined
  const { perServing, missing } = computeNutrition(recipe, foods)
  return { values: { ...perServing } as PortionValues, incomplete: missing.length > 0 }
}

function toLine(
  base: Pick<DayLine, 'id' | 'moment' | 'name' | 'portions' | 'slotId' | 'recipeId' | 'manual'>,
  values: PortionValues | undefined,
  incomplete: boolean,
): DayLine {
  if (!values) return { ...base, incomplete: true }
  const times = (v: number | undefined) => (v === undefined ? undefined : v * base.portions)
  const blank = values.protein === undefined || values.carbs === undefined || values.fat === undefined
  return {
    ...base,
    kcal: values.kcal * base.portions,
    protein: times(values.protein),
    carbs: times(values.carbs),
    fat: times(values.fat),
    incomplete: incomplete || blank,
  }
}

/** Ce qui est mangé un jour : les repas du planning, remplacés par leur ligne de journal s'il y en a une, et le journal. */
export function dayLines(
  state: TrackingState,
  week: WeekState,
  date: string,
  recipes: Map<string, Recipe>,
  foods: Map<string, Food> | undefined,
): DayLine[] {
  const ofDay = state.entries.filter((e) => e.date === date)
  const known = new Set(ofDay.map((e) => e.id))
  const lines: DayLine[] = []
  for (const s of week.slots) {
    if (s.date !== date || s.deletedAt || known.has(slotEntryId(s.id))) continue
    const recipe = recipes.get(s.recipeId)
    if (!recipe || recipe.deletedAt) continue
    const live = liveValues(recipe, foods)
    lines.push(
      toLine(
        { id: slotEntryId(s.id), moment: s.meal, name: recipe.name, portions: 1, slotId: s.id, recipeId: s.recipeId, manual: false },
        live?.values,
        live?.incomplete ?? true,
      ),
    )
  }
  for (const e of ofDay) {
    // Part changée, puis repas retiré du planning avant d'être figé : le repas n'a pas eu lieu.
    if (e.deletedAt || removedFromPlan(e, week)) continue
    const base = { id: e.id, moment: e.moment, name: e.name, portions: e.portions, slotId: e.slotId, recipeId: e.recipeId, manual: !e.recipeId }
    if (e.perPortion) {
      lines.push(toLine(base, e.perPortion, !!e.incomplete))
    } else {
      const live = liveValues(e.recipeId ? recipes.get(e.recipeId) : undefined, foods)
      lines.push(toLine(base, live?.values, live?.incomplete ?? true))
    }
  }
  // Tri stable : par moment, puis dans l'ordre d'ajout (planning d'abord, journal ensuite).
  return lines.sort((a, b) => MOMENTS.indexOf(a.moment) - MOMENTS.indexOf(b.moment))
}

export interface DayTotals {
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** Au moins une ligne mangée a des valeurs incomplètes ou inconnues. */
  approx: boolean
  /** Au moins une ligne avec une part > 0. */
  eaten: boolean
}

export function dayTotals(lines: DayLine[]): DayTotals {
  const totals: DayTotals = { kcal: 0, protein: 0, carbs: 0, fat: 0, approx: false, eaten: false }
  for (const l of lines) {
    if (l.portions <= 0) continue
    totals.eaten = true
    totals.kcal += l.kcal ?? 0
    totals.protein += l.protein ?? 0
    totals.carbs += l.carbs ?? 0
    totals.fat += l.fat ?? 0
    if (l.incomplete) totals.approx = true
  }
  return totals
}

const plusOneMs = (stamp: string) => new Date(Date.parse(stamp) + 1).toISOString()

/**
 * Le planning fait foi : chaque repas prévu d'un jour passé sans ligne de journal y est recopié,
 * et toute ligne passée qui suit encore sa recette reçoit ses valeurs. Sans effet si rien ne change.
 */
export function copyPastDays(
  state: TrackingState,
  week: WeekState,
  today: string,
  recipes: Map<string, Recipe>,
  foods: Map<string, Food>,
): TrackingState {
  let changed = false
  const entries = state.entries.map((e) => {
    if (!e.deletedAt && !e.perPortion && e.date < today && removedFromPlan(e, week)) {
      changed = true
      const stamp = plusOneMs(e.updatedAt)
      return { ...e, deletedAt: stamp, updatedAt: stamp }
    }
    if (e.date >= today || e.deletedAt || e.perPortion || !e.recipeId) return e
    const live = liveValues(recipes.get(e.recipeId), foods)
    if (!live) return e
    changed = true
    const frozen: JournalEntry = { ...e, perPortion: live.values, updatedAt: plusOneMs(e.updatedAt) }
    if (live.incomplete) frozen.incomplete = true
    return frozen
  })
  const known = new Set(entries.map((e) => e.id))
  for (const s of week.slots) {
    const id = slotEntryId(s.id)
    if (s.date >= today || s.deletedAt || known.has(id)) continue
    const recipe = recipes.get(s.recipeId)
    const live = liveValues(recipe, foods)
    if (!recipe || !live) continue
    changed = true
    known.add(id)
    const copy: JournalEntry = {
      id,
      date: s.date,
      moment: s.meal,
      slotId: s.id,
      recipeId: s.recipeId,
      name: recipe.name,
      portions: 1,
      perPortion: live.values,
      updatedAt: COPY_STAMP,
    }
    if (live.incomplete) copy.incomplete = true
    entries.push(copy)
  }
  return changed ? { ...state, entries } : state
}

/** Ligne qui suit encore un créneau du planning (pas figée) alors que ce créneau a été retiré. */
function removedFromPlan(e: JournalEntry, week: WeekState): boolean {
  return !!e.slotId && !e.perPortion && !!week.slots.find((s) => s.id === e.slotId)?.deletedAt
}
