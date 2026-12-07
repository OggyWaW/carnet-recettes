import { nextTimestamp } from './clock'
import { normalize } from './text'
import type { Food, IngredientLine, Recipe, Unit } from './types'
import { scaleQuantity } from './units'

/** Recette ajoutée à la liste. Horodatée par élément pour la fusion OneDrive. */
export interface ShoppingEntry {
  recipeId: string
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

export function liveEntries(state: ShoppingState): ShoppingEntry[] {
  return state.entries.filter((e) => !e.deletedAt)
}

/** Articles de la liste, additionnés par aliment et unité, groupés par rayon Ciqual. */
export function aggregate(entries: ShoppingEntry[], recipes: Map<string, Recipe>, foods: Map<string, Food>): ShoppingGroup[] {
  const items = new Map<string, ShoppingItem & { group: string }>()
  for (const entry of entries) {
    const recipe = recipes.get(entry.recipeId)
    if (entry.deletedAt || !recipe || recipe.deletedAt) continue
    const factor = entry.servings / Math.max(1, recipe.servings)
    for (const line of recipe.ingredients) {
      const key = itemKey(line)
      const item = items.get(key)
      if (item) {
        item.quantity += line.quantity * factor
        if (!item.recipes.includes(recipe.name)) item.recipes.push(recipe.name)
        continue
      }
      const food = line.ciqualCode ? foods.get(line.ciqualCode) : undefined
      items.set(key, {
        key,
        label: line.label,
        quantity: line.quantity * factor,
        unit: line.unit,
        recipes: [recipe.name],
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

/** Ajoute la recette ou change son nombre de parts. */
export function setEntry(state: ShoppingState, recipeId: string, servings: number, now = Date.now()): ShoppingState {
  const existing = state.entries.find((e) => e.recipeId === recipeId)
  const entry: ShoppingEntry = { recipeId, servings, updatedAt: nextTimestamp(existing?.updatedAt, now) }
  return {
    ...state,
    entries: existing ? state.entries.map((e) => (e === existing ? entry : e)) : [...state.entries, entry],
  }
}

/** Retrait logique : la ligne reste pour que la synchro propage le retrait. */
export function removeEntry(state: ShoppingState, recipeId: string, now = Date.now()): ShoppingState {
  return {
    ...state,
    entries: state.entries.map((e) => {
      if (e.recipeId !== recipeId || e.deletedAt) return e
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
  for (const e of liveEntries(state)) next = removeEntry(next, e.recipeId, now)
  for (const c of state.checked) if (c.done) next = setChecked(next, c.key, false, now)
  return next
}
