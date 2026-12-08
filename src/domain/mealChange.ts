import { nextTimestamp } from './clock'
import { mealChangeOf, mealRecipe, portionValues, type MealChange } from './meal'
import { entryKey, isChecked, itemKey, liveEntries, removeEntry, setChecked, setEntry, type ShoppingState } from './shopping'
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
  // Sans table (hors ligne), une ligne figée repasse en direct : la recopie des jours passés la figera de nouveau.
  foods: Map<string, Food> | undefined,
): MealStores {
  let { week, tracking, shopping } = stores
  const slot = 'slotId' in target ? week.slots.find((s) => s.id === target.slotId && !s.deletedAt) : undefined
  if ('slotId' in target && !slot) return stores

  const changed = slot && { ...withChange(slot, change), updatedAt: nextTimestamp(slot.updatedAt) }
  if (slot && changed) week = { ...week, slots: week.slots.map((s) => (s === slot ? changed : s)) }

  const entryId = slot ? slotEntryId(slot.id) : (target as { entryId: string }).entryId
  const entry = tracking.entries.find((e) => e.id === entryId && !e.deletedAt)
  if (entry?.recipeId) {
    // Une ligne figée garde sa propre copie de la modification : elle reste juste si le créneau disparaît.
    let next: JournalEntry = slot && !entry.perPortion ? entry : withChange(entry, change)
    if (entry.perPortion) {
      // Jour passé : la ligne ne suit plus rien, on recalcule ses valeurs.
      const recipe = recipes.get(entry.recipeId)
      const live = portionValues(recipe && mealRecipe(recipe, change ?? undefined), foods)
      const { incomplete: _old, perPortion: _values, ...rest } = next
      if (live) {
        next = { ...rest, perPortion: live.values }
        if (live.incomplete) next.incomplete = true
      } else if (!foods) {
        next = rest
      }
    }
    if (next !== entry) {
      const stamped = { ...next, updatedAt: nextTimestamp(entry.updatedAt) }
      tracking = { ...tracking, entries: tracking.entries.map((e) => (e === entry ? stamped : e)) }
    }
  }

  if (slot && changed) shopping = moveInShopping(shopping, slot, changed, recipes.get(slot.recipeId))
  return { week, tracking, shopping }
}

/**
 * Le repas modifié sort de l'entrée de sa recette dans Courses pour avoir la sienne ; il y revient sans modification.
 * Seul un repas envoyé depuis la Semaine (listé dans `slotIds`) sort : les parts ajoutées autrement ne bougent pas.
 */
function moveInShopping(shopping: ShoppingState, before: PlannedSlot, after: PlannedSlot, recipe: Recipe | undefined): ShoppingState {
  const live = liveEntries(shopping)
  const own = live.find((e) => e.slotId === before.id)
  const shared = live.find((e) => entryKey(e) === before.recipeId)
  let next = shopping
  if (own) {
    if (!mealChangeOf(after)) {
      // Retour à la recette : le repas rejoint l'entrée de sa recette.
      next = removeEntry(next, entryKey(own))
      next = setEntry(
        next,
        { recipeId: before.recipeId, slotIds: [...(shared?.slotIds ?? []), before.id] },
        (shared?.servings ?? 0) + own.servings,
      )
    }
  } else if (mealChangeOf(after) && shared?.slotIds?.includes(before.id)) {
    const left = shared.servings - before.servings
    const slotIds = shared.slotIds.filter((id) => id !== before.id)
    next = left > 0 ? setEntry(next, { recipeId: before.recipeId, slotIds }, left) : removeEntry(next, before.recipeId)
    next = setEntry(next, { recipeId: before.recipeId, slotId: before.id }, before.servings)
  } else {
    return shopping
  }
  return recipe ? uncheckGrown(next, before, after, recipe) : next
}

/** Quantités d'un repas par article de la liste. */
function slotItems(slot: PlannedSlot, recipe: Recipe): Map<string, number> {
  const meal = mealRecipe(recipe, mealChangeOf(slot))
  const factor = slot.servings / Math.max(1, meal.servings)
  const items = new Map<string, number>()
  for (const line of meal.ingredients) items.set(itemKey(line), (items.get(itemKey(line)) ?? 0) + line.quantity * factor)
  return items
}

/** Un article dont il faut plus qu'avant est à racheter : il est décoché, comme à l'envoi de la Semaine. */
function uncheckGrown(shopping: ShoppingState, before: PlannedSlot, after: PlannedSlot, recipe: Recipe): ShoppingState {
  const old = slotItems(before, recipe)
  let next = shopping
  for (const [key, quantity] of slotItems(after, recipe)) {
    if (quantity > (old.get(key) ?? 0) && isChecked(next, key)) next = setChecked(next, key, false)
  }
  return next
}
