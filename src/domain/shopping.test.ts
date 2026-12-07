import { CURRY } from './__fixtures__/curry'
import { FOOD_MAP } from './__fixtures__/foods'
import {
  aggregate,
  clearShopping,
  EMPTY_SHOPPING,
  isChecked,
  itemKey,
  removeEntry,
  setChecked,
  setEntry,
  type ShoppingState,
} from './shopping'
import type { Recipe } from './types'

const T = '2026-12-07T10:00:00.000Z'
const NOW = Date.parse(T)

const SALADE: Recipe = {
  ...CURRY,
  id: 'salade',
  name: 'Salade de pois chiches',
  servings: 2,
  ingredients: [
    { id: 'a', label: 'Pois chiches', quantity: 200, unit: 'g', ciqualCode: 'f-pois' },
    { id: 'b', label: 'Pois chiches', quantity: 1, unit: 'piece', ciqualCode: 'f-pois' },
    { id: 'c', label: 'Sel', quantity: 0, unit: 'g' },
  ],
}

const entry = (recipeId: string, servings: number) => ({ recipeId, servings, updatedAt: T })
const recipes = new Map([CURRY, SALADE].map((r) => [r.id, r]))
const find = (groups: ReturnType<typeof aggregate>, label: string, unit: string) =>
  groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group }))).find((i) => i.label === label && i.unit === unit)

describe('aggregate', () => {
  it('adds the same food in the same unit across recipes', () => {
    const groups = aggregate([entry('curry', 4), entry('salade', 2)], recipes, FOOD_MAP)
    const pois = find(groups, 'Pois chiches cuits', 'g')
    expect(pois?.quantity).toBe(680)
    expect(pois?.group).toBe('Légumineuses')
    expect(pois?.recipes).toEqual(['Curry de pois chiches au lait de coco', 'Salade de pois chiches'])
  })

  it('keeps one line per unit for the same food', () => {
    const groups = aggregate([entry('salade', 2)], recipes, FOOD_MAP)
    expect(find(groups, 'Pois chiches', 'g')?.quantity).toBe(200)
    expect(find(groups, 'Pois chiches', 'piece')?.quantity).toBe(1)
  })

  it('scales each recipe to the servings of its entry', () => {
    const groups = aggregate([entry('curry', 6)], recipes, FOOD_MAP)
    expect(find(groups, 'Pois chiches cuits', 'g')?.quantity).toBe(720)
    expect(find(groups, 'Oignon', 'piece')?.quantity).toBe(1.5)
  })

  it('puts lines without food in « Autres », last', () => {
    const groups = aggregate([entry('curry', 4), entry('salade', 2)], recipes, FOOD_MAP)
    expect(groups.at(-1)?.group).toBe('Autres')
    expect(groups.at(-1)?.items.map((i) => i.label)).toEqual(['Sel'])
    const names = groups.slice(0, -1).map((g) => g.group)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'fr')))
  })

  it('ignores removed entries and deleted recipes', () => {
    const deleted = new Map([['curry', { ...CURRY, deletedAt: T }]])
    expect(aggregate([{ ...entry('salade', 2), deletedAt: T }], recipes, FOOD_MAP)).toEqual([])
    expect(aggregate([entry('curry', 4)], deleted, FOOD_MAP)).toEqual([])
    expect(aggregate([entry('inconnue', 4)], recipes, FOOD_MAP)).toEqual([])
  })
})

describe('itemKey', () => {
  it('uses the food code when linked, the label otherwise', () => {
    expect(itemKey({ id: 'x', label: 'Pois', quantity: 1, unit: 'g', ciqualCode: 'f-pois' })).toBe('f-pois|g')
    expect(itemKey({ id: 'x', label: 'Sel fin', quantity: 1, unit: 'g' })).toBe('label:sel fin|g')
  })
})

describe('state changes', () => {
  it('adds, updates and removes a recipe with increasing timestamps', () => {
    let s: ShoppingState = setEntry(EMPTY_SHOPPING, 'curry', 4, NOW)
    expect(s.entries).toEqual([{ recipeId: 'curry', servings: 4, updatedAt: T }])
    s = setEntry(s, 'curry', 6, NOW)
    expect(s.entries).toHaveLength(1)
    expect(s.entries[0].servings).toBe(6)
    expect(s.entries[0].updatedAt > T).toBe(true)
    const before = s.entries[0].updatedAt
    s = removeEntry(s, 'curry', NOW)
    expect(s.entries[0].deletedAt).toBeDefined()
    expect(s.entries[0].updatedAt > before).toBe(true)
    s = setEntry(s, 'curry', 2, NOW)
    expect(s.entries[0].deletedAt).toBeUndefined()
  })

  it('checks and unchecks items', () => {
    let s = setChecked(EMPTY_SHOPPING, 'f-pois|g', true, NOW)
    expect(isChecked(s, 'f-pois|g')).toBe(true)
    s = setChecked(s, 'f-pois|g', false, NOW)
    expect(isChecked(s, 'f-pois|g')).toBe(false)
    expect(s.checked).toHaveLength(1)
  })

  it('clears the list: every entry removed, every item unchecked', () => {
    let s = setEntry(EMPTY_SHOPPING, 'curry', 4, NOW)
    s = setChecked(s, 'f-pois|g', true, NOW)
    s = clearShopping(s, NOW)
    expect(s.entries.every((e) => e.deletedAt)).toBe(true)
    expect(isChecked(s, 'f-pois|g')).toBe(false)
  })
})
