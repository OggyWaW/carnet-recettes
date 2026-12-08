import { nextTimestamp } from './clock'
import { normalize } from './text'
import { mealChangeOf, mealRecipe } from './meal'
import type { Food, IngredientLine, Recipe, Unit } from './types'
import { scaleQuantity } from './units'
import { dayLabel, type PlannedSlot } from './week'

/** Recette ajoutée à la liste. Horodatée par élément pour la fusion OneDrive. */
export interface ShoppingEntry {
  recipeId: string
  /** Repas modifié de la Semaine : l'entrée suit ses ingrédients du jour, à part des autres repas de la recette. */
  slotId?: string
  /** Créneaux de la Semaine compris dans ces parts (envoi depuis la Semaine) : seuls eux peuvent en sortir. */
  slotIds?: string[]
  servings: number
  updatedAt: string
  deletedAt?: string
}

/** Case cochée d'un article agrégé. */
export interface CheckedItem {
  key: string
  done: boolean
  updatedAt: string
}

export interface ShoppingState {
  entries: ShoppingEntry[]
  checked: CheckedItem[]
}

export interface ShoppingItem {
  key: string
  label: string
  quantity: number
  unit: Unit
  /** Noms des recettes qui demandent cet article. */
  recipes: string[]
}

export interface ShoppingGroup {
  group: string
  items: ShoppingItem[]
}

export const EMPTY_SHOPPING: ShoppingState = { entries: [], checked: [] }

export const OTHER_GROUP = 'Autres'

/** Même aliment Ciqual et même unité = même article ; sans aliment, le libellé fait foi. */
export function itemKey(line: IngredientLine): string {
  const id = line.ciqualCode ?? `label:${normalize(line.label)}`
  return `${id}|${line.unit}`
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const byFr = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' })

/** Identité d'une entrée : son créneau pour un repas modifié, sinon sa recette. */
export const entryKey = (e: Pick<ShoppingEntry, 'recipeId' | 'slotId'>) => (e.slotId ? `slot:${e.slotId}` : e.recipeId)

/** La recette dont l'entrée prend les ingrédients : celle du repas modifié si son créneau l'est encore. */
export function entryRecipe(entry: ShoppingEntry, recipe: Recipe, slots: Map<string, PlannedSlot>): Recipe {
  return entry.slotId ? mealRecipe(recipe, mealChangeOf(slots.get(entry.slotId))) : recipe
}

/** Nom affiché d'une entrée : « Quiche (modifiée, jeudi 10) » pour un repas modifié, sinon le nom de la recette. */
export function shoppingName(entry: ShoppingEntry, recipe: Recipe, slots: Map<string, PlannedSlot>): string {
  const slot = entry.slotId ? slots.get(entry.slotId) : undefined
  return slot && mealChangeOf(slot) ? `${recipe.name} (modifiée, ${dayLabel(slot.date).toLocaleLowerCase('fr')})` : recipe.name
}

export function liveEntries(state: ShoppingState): ShoppingEntry[] {
  return state.entries.filter((e) => !e.deletedAt)
}

/** Articles de la liste, additionnés par aliment et unité, groupés par rayon Ciqual. */
export function aggregate(
  entries: ShoppingEntry[],
  recipes: Map<string, Recipe>,
  foods: Map<string, Food>,
  slots: Map<string, PlannedSlot> = new Map(),
): ShoppingGroup[] {
  const items = new Map<string, ShoppingItem & { group: string }>()
  for (const entry of entries) {
    const official = recipes.get(entry.recipeId)
    if (entry.deletedAt || !official || official.deletedAt) continue
    const recipe = entryRecipe(entry, official, slots)
    const name = shoppingName(entry, official, slots)
    const factor = entry.servings / Math.max(1, recipe.servings)
    for (const line of recipe.ingredients) {
      const key = itemKey(line)
      const item = items.get(key)
      if (item) {
        item.quantity += line.quantity * factor
        if (!item.recipes.includes(name)) item.recipes.push(name)
        continue
      }
      const food = line.ciqualCode ? foods.get(line.ciqualCode) : undefined
      items.set(key, {
        key,
        label: line.label,
        quantity: line.quantity * factor,
        unit: line.unit,
        recipes: [name],
        group: food?.group ? capitalize(food.group) : OTHER_GROUP,
      })
    }
  }

  const groups = new Map<string, ShoppingItem[]>()
  for (const { group, ...item } of items.values()) {
    const list = groups.get(group) ?? []
    list.push({ ...item, quantity: scaleQuantity(item.quantity, item.unit, 1) })
    groups.set(group, list)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === OTHER_GROUP ? 1 : b === OTHER_GROUP ? -1 : byFr(a, b)))
    .map(([group, list]) => ({ group, items: list.sort((a, b) => byFr(a.label, b.label)) }))
}

/** Ajoute la recette (ou le repas modifié) ou change son nombre de parts. */
export function setEntry(
  state: ShoppingState,
  target: string | { recipeId: string; slotId?: string; slotIds?: string[] },
  servings: number,
  now = Date.now(),
): ShoppingState {
  const { recipeId, slotId, slotIds } = typeof target === 'string' ? { recipeId: target, slotId: undefined, slotIds: undefined } : target
  const key = entryKey({ recipeId, slotId })
  const existing = state.entries.find((e) => entryKey(e) === key)
  const entry: ShoppingEntry = { recipeId, servings, updatedAt: nextTimestamp(existing?.updatedAt, now) }
  if (slotId) entry.slotId = slotId
  if (slotIds && slotIds.length > 0) entry.slotIds = slotIds
  return {
    ...state,
    entries: existing ? state.entries.map((e) => (e === existing ? entry : e)) : [...state.entries, entry],
  }
}

/** Retrait logique : la ligne reste pour que la synchro propage le retrait. */
export function removeEntry(state: ShoppingState, key: string, now = Date.now()): ShoppingState {
  return {
    ...state,
    entries: state.entries.map((e) => {
      if (entryKey(e) !== key || e.deletedAt) return e
      const at = nextTimestamp(e.updatedAt, now)
      return { ...e, updatedAt: at, deletedAt: at }
    }),
  }
}

export function isChecked(state: ShoppingState, key: string): boolean {
  return state.checked.some((c) => c.key === key && c.done)
}

export function setChecked(state: ShoppingState, key: string, done: boolean, now = Date.now()): ShoppingState {
  const existing = state.checked.find((c) => c.key === key)
  const item: CheckedItem = { key, done, updatedAt: nextTimestamp(existing?.updatedAt, now) }
  return {
    ...state,
    checked: existing ? state.checked.map((c) => (c === existing ? item : c)) : [...state.checked, item],
  }
}

/** Retire toutes les recettes et décoche tous les articles. */
export function clearShopping(state: ShoppingState, now = Date.now()): ShoppingState {
  let next = state
  for (const e of liveEntries(state)) next = removeEntry(next, entryKey(e), now)
  for (const c of state.checked) if (c.done) next = setChecked(next, c.key, false, now)
  return next
}
