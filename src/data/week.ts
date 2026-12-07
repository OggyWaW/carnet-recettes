import { useLiveQuery } from 'dexie-react-hooks'
import {
  addSlot,
  EMPTY_WEEK,
  localDate,
  pruneSlots,
  removeSlot,
  weekTotals,
  type PlannedSlot,
  type WeekState,
} from '../domain/week'
import { notifyLocalChange } from './changes'
import { db } from './db'
import { liveEntries } from '../domain/shopping'
import { addManyToShopping, getShopping } from './shopping'

export const WEEK_KEY = 'semaine'

export async function getWeek(): Promise<WeekState> {
  const row = await db.meta.get(WEEK_KEY)
  const value = row?.value as Partial<WeekState> | undefined
  return Array.isArray(value?.slots) ? { slots: value.slots } : EMPTY_WEEK
}

/** Lecture, modification et écriture dans une seule transaction ; les créneaux trop anciens partent au passage. */
async function update(change: (s: WeekState) => WeekState): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const next = change(await getWeek())
    await db.meta.put({ key: WEEK_KEY, value: { slots: pruneSlots(next.slots, localDate(new Date())) } })
  })
  notifyLocalChange()
}

export const planRecipe = (slot: Pick<PlannedSlot, 'date' | 'meal' | 'recipeId' | 'servings'>) =>
  update((s) => addSlot(s, slot, crypto.randomUUID()))

export const unplan = (id: string) => update((s) => removeSlot(s, id))

/** Envoie aux Courses les recettes de la semaine, d'aujourd'hui à dimanche ; renvoie le nombre de recettes envoyées. */
export async function sendWeekToShopping(start: string, today: string): Promise<number> {
  const recipes = new Map((await db.recipes.toArray()).map((r) => [r.id, r]))
  const totals = weekTotals(await getWeek(), start, today, recipes)
  if (totals.size === 0) return 0
  // Une recette déjà dans Courses avec les mêmes parts n'est pas renvoyée : ses articles cochés le restent.
  const current = new Map(liveEntries(await getShopping()).map((e) => [e.recipeId, e.servings]))
  const changed = [...totals].filter(([id, servings]) => current.get(id) !== servings)
  if (changed.length > 0) await addManyToShopping(changed.map(([id, servings]) => ({ recipe: recipes.get(id)!, servings })))
  return totals.size
}

/** Planning réactif ; undefined pendant le premier chargement. */
export function useWeek(): WeekState | undefined {
  return useLiveQuery(getWeek)
}
