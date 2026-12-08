import type { MealChange } from '../domain/meal'
import { applyMealChange, type MealTarget } from '../domain/mealChange'
import { pruneSlots } from '../domain/week'
import { notifyLocalChange } from './changes'
import { db } from './db'
import { loadFoods } from './foods'
import { getShopping, SHOPPING_KEY } from './shopping'
import { getTracking, putTracking } from './tracking'
import { getWeek, WEEK_KEY } from './week'

/**
 * Enregistre un repas fait autrement ce jour-là, ou revient à la recette (`change` null).
 * Semaine, journal et Courses changent ensemble ; la recette du carnet n'est jamais écrite.
 */
export async function saveMealChange(target: MealTarget, change: MealChange | null, today: string): Promise<void> {
  // Hors transaction : la table Ciqual se charge par le réseau. Sans elle, le repas est quand même enregistré.
  const foods = await loadFoods().catch(() => undefined)
  await db.transaction('rw', db.meta, db.recipes, async () => {
    const [week, tracking, shopping, recipes] = await Promise.all([getWeek(), getTracking(), getShopping(), db.recipes.toArray()])
    const next = applyMealChange({ week, tracking, shopping }, target, change, new Map(recipes.map((r) => [r.id, r])), foods, today)
    if (next.week !== week) await db.meta.put({ key: WEEK_KEY, value: { slots: pruneSlots(next.week.slots, today) } })
    if (next.tracking !== tracking) await putTracking(next.tracking)
    if (next.shopping !== shopping) await db.meta.put({ key: SHOPPING_KEY, value: next.shopping })
  })
  notifyLocalChange()
}
