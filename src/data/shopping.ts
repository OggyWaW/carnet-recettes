import { useLiveQuery } from 'dexie-react-hooks'
import {
  clearShopping as clearState,
  EMPTY_SHOPPING,
  itemKey,
  removeEntry,
  setChecked,
  setEntry,
  type ShoppingState,
} from '../domain/shopping'
import { mealChangeOf, mealRecipe } from '../domain/meal'
import type { Recipe } from '../domain/types'
import { EMPTY_WEEK, type WeekState } from '../domain/week'
import { notifyLocalChange } from './changes'
import { db } from './db'

export const SHOPPING_KEY = 'shopping'
const KEY = SHOPPING_KEY

export async function getShopping(): Promise<ShoppingState> {
  const row = await db.meta.get(KEY)
  return (row?.value as ShoppingState | undefined) ?? EMPTY_SHOPPING
}

/** Lecture, modification et écriture dans une seule transaction. */
async function update(change: (s: ShoppingState) => ShoppingState): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    await db.meta.put({ key: KEY, value: change(await getShopping()) })
  })
  notifyLocalChange()
}

/** Une recette à envoyer : un repas modifié (`slotId`), ou les créneaux de la Semaine qu'elle regroupe (`slotIds`). */
export interface ShoppingItemToSend {
  recipe: Recipe
  servings: number
  slotId?: string
  slotIds?: string[]
}

/** Ajoute les recettes (ou change leurs parts) et décoche leurs articles : ils sont à racheter. */
export function addManyToShopping(items: ShoppingItemToSend[], week: WeekState = EMPTY_WEEK): Promise<void> {
  const slots = new Map(week.slots.map((s) => [s.id, s]))
  return update((s) => {
    let next = s
    for (const { recipe, servings, slotId, slotIds } of items) {
      next = setEntry(next, { recipeId: recipe.id, slotId, slotIds }, servings)
      const bought = slotId ? mealRecipe(recipe, mealChangeOf(slots.get(slotId))) : recipe
      for (const line of bought.ingredients) {
        const key = itemKey(line)
        if (next.checked.some((c) => c.key === key && c.done)) next = setChecked(next, key, false)
      }
    }
    return next
  })
}

export const addToShopping = (recipe: Recipe, servings: number) => addManyToShopping([{ recipe, servings }])

/** Retire une entrée, par sa clé (`entryKey`). */
export const removeFromShopping = (key: string) => update((s) => removeEntry(s, key))
export const toggleShoppingItem = (key: string, done: boolean) => update((s) => setChecked(s, key, done))
export const clearShopping = () => update((s) => clearState(s))

/** État réactif de la liste ; undefined pendant le premier chargement. */
export function useShopping(): ShoppingState | undefined {
  return useLiveQuery(getShopping)
}
