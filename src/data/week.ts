import { useLiveQuery } from 'dexie-react-hooks'
import {
  addSlot,
  EMPTY_WEEK,
  localDate,
  pruneSlots,
  removeSlot,
  modifiedSlots,
  setSlotServings,
  weekTotals,
  weekSlotIds,
  type PlannedSlot,
  type WeekState,
} from '../domain/week'
import { notifyLocalChange } from './changes'
import { db } from './db'
import { entryKey, liveEntries } from '../domain/shopping'
import { addManyToShopping, getShopping, type ShoppingItemToSend } from './shopping'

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

/** Place une recette sur un repas ; renvoie l'id du créneau créé. */
export async function planRecipe(slot: Pick<PlannedSlot, 'date' | 'meal' | 'recipeId' | 'servings'>): Promise<string> {
  const id = crypto.randomUUID()
  await update((s) => addSlot(s, slot, id))
  return id
}

export const unplan = (id: string) => update((s) => removeSlot(s, id))

export const changeServings = (id: string, servings: number) => update((s) => setSlotServings(s, id, servings))

/** Envoie aux Courses les recettes des `days` jours affichés, à partir d'aujourd'hui ; renvoie le nombre de recettes envoyées. */
export async function sendWeekToShopping(start: string, today: string, days = 7): Promise<number> {
  const recipes = new Map((await db.recipes.toArray()).map((r) => [r.id, r]))
  const week = await getWeek()
  const totals = weekTotals(week, start, today, recipes, days)
  const modified = modifiedSlots(week, start, today, recipes, days)
  const ids = weekSlotIds(week, start, today, recipes, days)
  const items = [
    ...[...totals].map(([id, servings]): ShoppingItemToSend => ({ recipe: recipes.get(id)!, servings, slotIds: ids.get(id) })),
    ...modified.map((s): ShoppingItemToSend => ({ recipe: recipes.get(s.recipeId)!, servings: s.servings, slotId: s.id })),
  ]
  if (items.length === 0) return 0
  // Une recette (ou un repas modifié) déjà dans Courses avec les mêmes parts n'est pas renvoyée : ses articles cochés le restent.
  const sameSlots = (a: string[] = [], b: string[] = []) => a.length === b.length && a.every((id) => b.includes(id))
  const current = new Map(liveEntries(await getShopping()).map((e) => [entryKey(e), e]))
  const changed = items.filter((i) => {
    const e = current.get(entryKey({ recipeId: i.recipe.id, slotId: i.slotId }))
    return e?.servings !== i.servings || !sameSlots(e.slotIds, i.slotIds)
  })
  if (changed.length > 0) await addManyToShopping(changed, week)
  // Un repas modifié reste la même recette : il ne compte pas une fois de plus.
  return new Set(items.map((i) => i.recipe.id)).size
}

/** Planning réactif ; undefined pendant le premier chargement. */
export function useWeek(): WeekState | undefined {
  return useLiveQuery(getWeek)
}
