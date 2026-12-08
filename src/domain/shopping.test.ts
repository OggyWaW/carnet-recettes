import { CURRY } from './__fixtures__/curry'
import { FOOD_MAP } from './__fixtures__/foods'
import {
  aggregate,
  clearShopping,
  entryKey,
  EMPTY_SHOPPING,
  isChecked,
  itemKey,
  liveEntries,
  removeEntry,
  setChecked,
  setEntry,
  shoppingName,
  type ShoppingState,
} from './shopping'
import { mergeShopping } from '../sync/merge'
import type { Recipe } from './types'
import { modifiedSlots, weekTotals, type PlannedSlot } from './week'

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

describe('a meal changed for one day', () => {
  // Jeudi 10 décembre 2026 : curry sans pois chiches, pour ses 4 parts.
  const changed: PlannedSlot = {
    id: 's2',
    date: '2026-12-10',
    meal: 'soir',
    recipeId: 'curry',
    servings: 4,
    updatedAt: T,
    ingredients: CURRY.ingredients.filter((l) => l.ciqualCode !== 'f-pois'),
    baseServings: 4,
  }
  const slots = new Map([[changed.id, changed]])
  const slotEntry = { ...entry('curry', 4), slotId: 's2' }
  const NAME = 'Curry de pois chiches au lait de coco (modifiée, jeudi 10)'

  it('lists a modified meal apart, with its own ingredients and name', () => {
    const groups = aggregate([entry('curry', 4), slotEntry], recipes, FOOD_MAP, slots)
    expect(find(groups, 'Pois chiches cuits', 'g')).toMatchObject({ quantity: 480, recipes: [CURRY.name] })
    expect(find(groups, 'Lait de coco', 'ml')).toMatchObject({ quantity: 800, recipes: [CURRY.name, NAME] })
    expect(shoppingName(slotEntry, CURRY, slots)).toBe(NAME)
  })

  it('falls back to the recipe when the slot is gone or no longer modified', () => {
    const plain = new Map([[changed.id, { ...changed, ingredients: undefined, baseServings: undefined }]])
    for (const s of [new Map<string, PlannedSlot>(), plain]) {
      expect(find(aggregate([slotEntry], recipes, FOOD_MAP, s), 'Pois chiches cuits', 'g')?.quantity).toBe(480)
    }
    expect(shoppingName(slotEntry, CURRY, new Map())).toBe(CURRY.name)
    expect(shoppingName(slotEntry, CURRY, plain)).toBe(CURRY.name)
  })

  it('keys entries by slot so a recipe entry and a slot entry live side by side', () => {
    let s = setEntry(EMPTY_SHOPPING, 'curry', 4, NOW)
    s = setEntry(s, { recipeId: 'curry', slotId: 's2' }, 2, NOW)
    expect(s.entries.map(entryKey)).toEqual(['curry', 'slot:s2'])
    s = setEntry(s, { recipeId: 'curry', slotId: 's2' }, 3, NOW)
    expect(s.entries).toHaveLength(2)
    expect(liveEntries(removeEntry(s, 'slot:s2', NOW)).map(entryKey)).toEqual(['curry'])
    expect(liveEntries(clearShopping(s, NOW))).toEqual([])
  })

  it('merges old entries without slot and new slot entries without losing any', () => {
    const merged = mergeShopping({ entries: [entry('curry', 4)], checked: [] }, { entries: [slotEntry], checked: [] })
    expect(merged.entries.map(entryKey).sort()).toEqual(['curry', 'slot:s2'])
  })

  it('leaves modified meals out of the recipe totals', () => {
    const week = { slots: [{ ...changed, id: 's1', ingredients: undefined, baseServings: undefined }, changed] }
    expect(weekTotals(week, '2026-12-07', '2026-12-08', recipes)).toEqual(new Map([['curry', 4]]))
    expect(modifiedSlots(week, '2026-12-07', '2026-12-08', recipes).map((s) => s.id)).toEqual(['s2'])
  })
})
