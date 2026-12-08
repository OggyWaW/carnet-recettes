import { useLiveQuery } from 'dexie-react-hooks'
import { isValidWeight } from '../domain/body'
import { nextTimestamp } from '../domain/clock'
import {
  copyPastDays,
  EMPTY_TRACKING,
  type DayLine,
  type FoodAmount,
  type JournalEntry,
  type Moment,
  type PortionValues,
  type Profile,
  type TrackingState,
} from '../domain/tracking'
import { localDate } from '../domain/week'
import { notifyLocalChange } from './changes'
import { db } from './db'
import { loadFoods } from './foods'
import { getWeek } from './week'

export const TRACKING_KEY = 'suivi'

/** Lit un état de suivi ; undefined si sa forme est inattendue. */
export function readTracking(value: unknown): TrackingState | undefined {
  if (!value || typeof value !== 'object') return undefined
  const v = value as Partial<TrackingState>
  if (!Array.isArray(v.entries) || !Array.isArray(v.weights)) return undefined
  return { profile: v.profile, weights: v.weights, entries: v.entries }
}

export async function getTracking(): Promise<TrackingState> {
  const row = await db.meta.get(TRACKING_KEY)
  return readTracking(row?.value) ?? EMPTY_TRACKING
}

/** Suivi réactif ; undefined pendant le premier chargement. */
export function useTracking(): TrackingState | undefined {
  return useLiveQuery(getTracking)
}

/** Écriture locale, sans prévenir la synchro (elle-même, et la recopie automatique). */
export async function putTracking(state: TrackingState): Promise<void> {
  await db.meta.put({ key: TRACKING_KEY, value: state })
}

async function update(change: (s: TrackingState) => TrackingState): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    await putTracking(change(await getTracking()))
  })
  notifyLocalChange()
}

/** Remplace (ou ajoute) une ligne de journal, avec un horodatage plus récent que l'ancien. */
function upsertEntry(s: TrackingState, id: string, change: (old: JournalEntry | undefined) => Omit<JournalEntry, 'updatedAt'>): TrackingState {
  const old = s.entries.find((e) => e.id === id)
  const next: JournalEntry = { ...change(old), updatedAt: nextTimestamp(old?.updatedAt) }
  return { ...s, entries: old ? s.entries.map((e) => (e.id === id ? next : e)) : [...s.entries, next] }
}

/** Ma part d'une ligne de la Journée ; un repas du planning prend sa ligne de journal à ce moment. */
export function setPortions(line: DayLine, date: string, portions: number): Promise<void> {
  return update((s) =>
    upsertEntry(s, line.id, (old) =>
      old
        ? { ...old, portions }
        : { id: line.id, date, moment: line.moment, slotId: line.slotId, recipeId: line.recipeId, name: line.name, portions },
    ),
  )
}

export function addManualEntry(input: { date: string; moment: Moment; name: string; values: PortionValues }): Promise<void> {
  const id = crypto.randomUUID()
  return update((s) =>
    upsertEntry(s, id, () => ({ id, date: input.date, moment: input.moment, name: input.name, portions: 1, perPortion: input.values })),
  )
}

/** Aliment de la table noté à part : une part, valeurs calculées à l'enregistrement. */
export function addFoodEntry(input: { date: string; moment: Moment; name: string; food: FoodAmount; values: PortionValues }): Promise<void> {
  const id = crypto.randomUUID()
  return update((s) =>
    upsertEntry(s, id, () => ({ id, date: input.date, moment: input.moment, name: input.name, portions: 1, food: input.food, perPortion: input.values })),
  )
}

export function updateFoodEntry(id: string, input: { name: string; food: FoodAmount; values: PortionValues }): Promise<void> {
  return update((s) =>
    s.entries.some((e) => e.id === id) ? upsertEntry(s, id, (old) => ({ ...old!, name: input.name, food: input.food, perPortion: input.values })) : s,
  )
}

export function addRecipeEntry(input: { date: string; moment: Moment; recipeId: string; name: string }): Promise<void> {
  const id = crypto.randomUUID()
  return update((s) => upsertEntry(s, id, () => ({ id, ...input, portions: 1 })))
}

export function updateManualEntry(id: string, input: { name: string; values: PortionValues }): Promise<void> {
  return update((s) => (s.entries.some((e) => e.id === id) ? upsertEntry(s, id, (old) => {
        // Une saisie à la main n'a pas d'aliment de la table : remplacer un aliment par une saisie le retire.
        const { food: _food, incomplete: _incomplete, ...rest } = old!
        return { ...rest, name: input.name, perPortion: input.values }
      }) : s))
}

export function removeEntry(id: string): Promise<void> {
  return update((s) =>
    s.entries.some((e) => e.id === id)
      ? upsertEntry(s, id, (old) => ({ ...old!, deletedAt: new Date().toISOString() }))
      : s,
  )
}

/** Une pesée par jour ; changer sa date supprime celle de l'ancienne date. */
export async function saveWeight(date: string, kg: number, previousDate?: string): Promise<void> {
  if (!isValidWeight(kg)) throw new Error('Poids hors limites')
  if (date > localDate(new Date())) throw new Error('Date future')
  await update((s) => {
    const now = new Date().toISOString()
    let weights = s.weights
    const put = (id: string, change: (old: (typeof weights)[number] | undefined) => (typeof weights)[number]) => {
      const old = weights.find((w) => w.id === id)
      const next = change(old)
      weights = old ? weights.map((w) => (w.id === id ? next : w)) : [...weights, next]
    }
    if (previousDate && previousDate !== date) {
      put(previousDate, (old) => ({ ...(old ?? { id: previousDate, date: previousDate, kg }), deletedAt: now, updatedAt: nextTimestamp(old?.updatedAt) }))
    }
    put(date, (old) => ({ id: date, date, kg: Math.round(kg * 10) / 10, updatedAt: nextTimestamp(old?.updatedAt) }))
    return { ...s, weights }
  })
}

export function removeWeight(date: string): Promise<void> {
  return update((s) => ({
    ...s,
    weights: s.weights.map((w) => (w.id === date ? { ...w, deletedAt: new Date().toISOString(), updatedAt: nextTimestamp(w.updatedAt) } : w)),
  }))
}

export function saveProfile(profile: Omit<Profile, 'updatedAt'>): Promise<void> {
  return update((s) => ({ ...s, profile: { ...profile, updatedAt: nextTimestamp(s.profile?.updatedAt) } }))
}

/** Dernières saisies à la main, sans doublon de nom (majuscules ignorées), les plus récentes d'abord. */
export function recentManualEntries(state: TrackingState, limit = 8): JournalEntry[] {
  const seen = new Set<string>()
  const result: JournalEntry[] = []
  // À date égale, la dernière ajoutée (plus loin dans la liste) d'abord.
  const manual = state.entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !e.recipeId && !e.food && !e.deletedAt && e.perPortion)
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || b.i - a.i)
    .map(({ e }) => e)
  for (const e of manual) {
    const key = e.name.trim().toLocaleLowerCase('fr')
    if (seen.has(key)) continue
    seen.add(key)
    result.push(e)
    if (result.length === limit) break
  }
  return result
}

/** Derniers aliments notés, sans doublon d'aliment et de quantité, les plus récents d'abord. */
export function recentFoodEntries(state: TrackingState, limit = 8): JournalEntry[] {
  const seen = new Set<string>()
  const result: JournalEntry[] = []
  const foods = state.entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.food && !e.deletedAt)
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || b.i - a.i)
    .map(({ e }) => e)
  for (const e of foods) {
    const key = `${e.food!.code}|${e.food!.quantity}|${e.food!.unit}`
    if (seen.has(key)) continue
    seen.add(key)
    result.push(e)
    if (result.length === limit) break
  }
  return result
}

/** Recopie dans le journal les repas prévus des jours passés. Sans table Ciqual, rien n'est fait. */
export async function runJournalCopy(today: string): Promise<void> {
  const foods = await loadFoods()
  await db.transaction('rw', db.meta, db.recipes, async () => {
    const [state, week, recipes] = await Promise.all([getTracking(), getWeek(), db.recipes.toArray()])
    const next = copyPastDays(state, week, today, new Map(recipes.map((r) => [r.id, r])), foods)
    if (next !== state) await putTracking(next)
  })
}
