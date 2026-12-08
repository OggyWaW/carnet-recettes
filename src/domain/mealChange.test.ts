import { CURRY } from './__fixtures__/curry'
import { applyMealChange, type MealStores } from './mealChange'
import { EMPTY_SHOPPING, entryKey, isChecked, liveEntries, setChecked, setEntry } from './shopping'
import { EMPTY_TRACKING, type JournalEntry } from './tracking'
import type { Food, Recipe } from './types'
import type { PlannedSlot } from './week'

// 1 kg d'un aliment à 100 kcal / 100 g pour 2 parts : 500 kcal par part.
const FOODS = new Map<string, Food>([['f', { code: 'f', name: 'Test', group: 'x', kcal: 100, protein: 10, carbs: 5, fat: 2 }]])
const R: Recipe = { ...CURRY, id: 'r', name: 'Gratin', servings: 2, ingredients: [{ id: 'i', label: 'Test', quantity: 1000, unit: 'g', ciqualCode: 'f' }] }
const RECIPES = new Map([[R.id, R]])
const HALF = { ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 }
const TODAY = '2026-12-08'
const T = '2026-12-01T10:00:00.000Z'

const slot = (id: string, date: string, servings = 4): PlannedSlot => ({ id, date, meal: 'soir', recipeId: 'r', servings, updatedAt: T })
const stores = (slots: PlannedSlot[], entries: JournalEntry[] = [], shopping = EMPTY_SHOPPING): MealStores => ({
  week: { slots },
  tracking: { ...EMPTY_TRACKING, entries },
  shopping,
})
const servingsByKey = (s: MealStores) => Object.fromEntries(liveEntries(s.shopping).map((e) => [entryKey(e), e.servings]))

describe('applyMealChange', () => {
  it('stores the change on the slot, and removes it to go back to the recipe', () => {
    const changed = applyMealChange(stores([slot('a', '2026-12-10')]), { slotId: 'a' }, HALF, RECIPES, FOODS)
    expect(changed.week.slots[0]).toMatchObject(HALF)
    expect(changed.week.slots[0].updatedAt > T).toBe(true)
    const back = applyMealChange(changed, { slotId: 'a' }, null, RECIPES, FOODS)
    expect(back.week.slots[0]).not.toHaveProperty('ingredients')
    expect(back.week.slots[0]).not.toHaveProperty('baseServings')
  })

  it('moves an upcoming meal already in Courses to its own entry, and back', () => {
    const shopping = setEntry(EMPTY_SHOPPING, { recipeId: 'r', slotIds: ['a', 'b'] }, 8)
    const start = stores([slot('a', '2026-12-09'), slot('b', '2026-12-10')], [], shopping)
    const changed = applyMealChange(start, { slotId: 'b' }, HALF, RECIPES, FOODS)
    expect(servingsByKey(changed)).toEqual({ r: 4, 'slot:b': 4 })
    const back = applyMealChange(changed, { slotId: 'b' }, null, RECIPES, FOODS)
    expect(servingsByKey(back)).toEqual({ r: 8 })
    expect(liveEntries(back.shopping).find((e) => e.recipeId === 'r')?.slotIds?.sort()).toEqual(['a', 'b'])
  })

  it('removes the recipe entry when the modified meal was its only one', () => {
    const start = stores([slot('a', '2026-12-09')], [], setEntry(EMPTY_SHOPPING, { recipeId: 'r', slotIds: ['a'] }, 4))
    expect(servingsByKey(applyMealChange(start, { slotId: 'a' }, HALF, RECIPES, FOODS))).toEqual({ 'slot:a': 4 })
  })

  it('leaves the recipe entry alone when the meal was not sent with it', () => {
    // Courses remplies depuis la fiche recette, ou pour d'autres jours : ces parts ne sont pas celles de ce repas.
    const byHand = setEntry(EMPTY_SHOPPING, 'r', 3)
    expect(applyMealChange(stores([slot('a', '2026-12-22')], [], byHand), { slotId: 'a' }, HALF, RECIPES, FOODS).shopping).toBe(byHand)
    const otherDays = setEntry(EMPTY_SHOPPING, { recipeId: 'r', slotIds: ['b'] }, 3)
    const start = stores([slot('a', '2026-12-22'), slot('b', '2026-12-09', 3)], [], otherDays)
    expect(applyMealChange(start, { slotId: 'a' }, HALF, RECIPES, FOODS).shopping).toBe(otherDays)
  })

  it('unchecks an item the modified meal needs more of', () => {
    const MORE = { ingredients: [{ ...R.ingredients[0], quantity: 1500 }], baseServings: 2 }
    let shopping = setEntry(EMPTY_SHOPPING, { recipeId: 'r', slotIds: ['a'] }, 4)
    shopping = setChecked(shopping, 'f|g', true)
    const more = applyMealChange(stores([slot('a', '2026-12-09')], [], shopping), { slotId: 'a' }, MORE, RECIPES, FOODS)
    expect(isChecked(more.shopping, 'f|g')).toBe(false)
    const less = applyMealChange(stores([slot('a', '2026-12-09')], [], shopping), { slotId: 'a' }, HALF, RECIPES, FOODS)
    expect(isChecked(less.shopping, 'f|g')).toBe(true)
  })

  it('leaves Courses alone for a meal that was not sent', () => {
    expect(applyMealChange(stores([slot('a', '2026-12-09')]), { slotId: 'a' }, HALF, RECIPES, FOODS).shopping).toBe(EMPTY_SHOPPING)
  })

  it('updates the frozen journal line of a past meal, and restores the recipe values', () => {
    const frozen: JournalEntry = {
      id: 'slot:a',
      slotId: 'a',
      recipeId: 'r',
      date: '2026-12-07',
      moment: 'soir',
      name: 'Gratin',
      portions: 1,
      perPortion: { kcal: 500, protein: 50, carbs: 25, fat: 10 },
      updatedAt: T,
    }
    const changed = applyMealChange(stores([slot('a', '2026-12-07')], [frozen]), { slotId: 'a' }, HALF, RECIPES, FOODS)
    expect(changed.tracking.entries[0].perPortion).toEqual({ kcal: 250, protein: 25, carbs: 12.5, fat: 5 })
    expect(changed.tracking.entries[0]).toMatchObject(HALF)
    const back = applyMealChange(changed, { slotId: 'a' }, null, RECIPES, FOODS)
    expect(back.tracking.entries[0].perPortion?.kcal).toBe(500)
    expect(back.tracking.entries[0]).not.toHaveProperty('ingredients')
  })

  it('lets a frozen line follow the recipe again when the food table is missing (offline)', () => {
    const frozen: JournalEntry = {
      id: 'x', recipeId: 'r', date: '2026-12-07', moment: 'soir', name: 'Gratin', portions: 1,
      perPortion: { kcal: 500 }, updatedAt: T,
    }
    const changed = applyMealChange(stores([], [frozen]), { entryId: 'x' }, HALF, RECIPES, undefined)
    expect(changed.tracking.entries[0]).toMatchObject(HALF)
    expect(changed.tracking.entries[0].perPortion).toBeUndefined()
  })

  it('modifies a hand-added recipe line through its entry', () => {
    const e: JournalEntry = { id: 'x', recipeId: 'r', date: TODAY, moment: 'midi', name: 'Gratin', portions: 1, updatedAt: T }
    const changed = applyMealChange(stores([], [e]), { entryId: 'x' }, HALF, RECIPES, FOODS)
    expect(changed.tracking.entries[0]).toMatchObject(HALF)
    expect(changed.tracking.entries[0].perPortion).toBeUndefined()
    expect(applyMealChange(changed, { entryId: 'x' }, null, RECIPES, FOODS).tracking.entries[0]).not.toHaveProperty('ingredients')
  })

  it('does nothing for a slot that no longer exists', () => {
    const start = stores([{ ...slot('a', '2026-12-09'), deletedAt: T }])
    expect(applyMealChange(start, { slotId: 'a' }, HALF, RECIPES, FOODS)).toBe(start)
  })
})
