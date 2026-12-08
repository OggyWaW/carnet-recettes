import { nextTimestamp } from './clock'
import { mealRecipe, portionValues, type MealChange } from './meal'
import { entryKey, liveEntries, removeEntry, setEntry, type ShoppingState } from './shopping'
import { slotEntryId, type JournalEntry, type TrackingState } from './tracking'
import type { Food, Recipe } from './types'
import type { PlannedSlot, WeekState } from './week'

/** Le repas à modifier : un créneau de la Semaine, ou une ligne de journal sans créneau (recette ajoutée dans la Journée). */
export type MealTarget = { slotId: string } | { entryId: string }

export interface MealStores {
  week: WeekState
  tracking: TrackingState
  shopping: ShoppingState
}

/** Pose ou retire (`change` null) la modification sur un créneau ou une ligne de journal. */
function withChange<T extends Pick<PlannedSlot, 'ingredients' | 'baseServings'>>(x: T, change: MealChange | null): T {
  const { ingredients: _i, baseServings: _b, ...rest } = x
  return (change ? { ...rest, ingredients: change.ingredients, baseServings: change.baseServings } : rest) as T
}

/**
 * Enregistre (ou annule, `change` null) un repas fait autrement ce jour-là. La recette n'est jamais touchée.
 * - Le créneau porte la modification ; sans créneau, c'est la ligne de journal.
 * - Une ligne de journal déjà figée (jour passé) reçoit aussitôt ses nouvelles valeurs.
 * - Un repas du jour ou à venir déjà envoyé aux Courses y prend sa propre entrée (et la rend en revenant à la recette).
 */
export function applyMealChange(
  stores: MealStores,
  target: MealTarget,
  change: MealChange | null,
  recipes: Map<string, Recipe>,
  // Sans table (hors ligne), une ligne figée garde ses valeurs plutôt que d'en prendre de fausses.
  foods: Map<string, Food> | undefined,
  today: string,
): MealStores {
  let { week, tracking, shopping } = stores
  const slot = 'slotId' in target ? week.slots.find((s) => s.id === target.slotId && !s.deletedAt) : undefined
  if ('slotId' in target && !slot) return stores

  if (slot) {
    week = {
      ...week,
      slots: week.slots.map((s) => (s === slot ? { ...withChange(s, change), updatedAt: nextTimestamp(s.updatedAt) } : s)),
    }
  }

  const entryId = slot ? slotEntryId(slot.id) : (target as { entryId: string }).entryId
  const entry = tracking.entries.find((e) => e.id === entryId && !e.deletedAt)
  if (entry?.recipeId) {
    let next: JournalEntry = slot ? entry : withChange(entry, change)
    if (entry.perPortion) {
      // Jour passé : la ligne ne suit plus rien, on recalcule ses valeurs.
      const recipe = recipes.get(entry.recipeId)
      const live = portionValues(recipe && mealRecipe(recipe, change ?? undefined), foods)
      if (live) {
        const { incomplete: _old, ...rest } = next
        next = { ...rest, perPortion: live.values }
        if (live.incomplete) next.incomplete = true
      }
    }
    if (next !== entry) {
      const stamped = { ...next, updatedAt: nextTimestamp(entry.updatedAt) }
      tracking = { ...tracking, entries: tracking.entries.map((e) => (e === entry ? stamped : e)) }
    }
  }

  if (slot && slot.date >= today) shopping = moveInShopping(shopping, slot, change !== null)
  return { week, tracking, shopping }
}

/** Le repas modifié sort de l'entrée de sa recette dans Courses pour avoir la sienne ; il y revient sans modification. */
function moveInShopping(shopping: ShoppingState, slot: PlannedSlot, modified: boolean): ShoppingState {
  const live = liveEntries(shopping)
  const own = live.find((e) => e.slotId === slot.id)
  const shared = live.find((e) => entryKey(e) === slot.recipeId)
  if (modified) {
    if (own || !shared) return shopping
    const left = shared.servings - slot.servings
    const next = left > 0 ? setEntry(shopping, slot.recipeId, left) : removeEntry(shopping, slot.recipeId)
    return setEntry(next, { recipeId: slot.recipeId, slotId: slot.id }, slot.servings)
  }
  if (!own) return shopping
  const next = removeEntry(shopping, entryKey(own))
  return setEntry(next, slot.recipeId, (shared?.servings ?? 0) + own.servings)
}
