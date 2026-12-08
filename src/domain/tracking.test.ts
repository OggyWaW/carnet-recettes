import { CURRY } from './__fixtures__/curry'
import {
  COPY_STAMP,
  copyPastDays,
  dayLines,
  dayTotals,
  EMPTY_TRACKING,
  slotEntryId,
  type JournalEntry,
  type TrackingState,
} from './tracking'
import type { Food, Recipe } from './types'
import type { PlannedSlot, WeekState } from './week'

// 1 kg d'un aliment à 100 kcal / 100 g pour 2 parts : 500 kcal par part.
const FOODS = new Map<string, Food>([['f', { code: 'f', name: 'Test', group: 'x', kcal: 100, protein: 10, carbs: 5, fat: 2 }]])
const R: Recipe = { ...CURRY, id: 'r', name: 'Gratin', servings: 2, ingredients: [{ id: 'i', label: 'Test', quantity: 1000, unit: 'g', ciqualCode: 'f' }] }
const RECIPES = new Map([[R.id, R]])

const slot = (id: string, date: string, meal: 'midi' | 'soir' = 'midi'): PlannedSlot => ({
  id,
  date,
  meal,
  recipeId: 'r',
  servings: 4,
  updatedAt: '2026-12-01T10:00:00.000Z',
})
const week = (...slots: PlannedSlot[]): WeekState => ({ slots })
const entry = (e: Partial<JournalEntry> & Pick<JournalEntry, 'id'>): JournalEntry => ({
  date: '2026-12-08',
  moment: 'midi',
  name: 'Gratin',
  portions: 1,
  updatedAt: '2026-12-08T10:00:00.000Z',
  ...e,
})
const state = (...entries: JournalEntry[]): TrackingState => ({ ...EMPTY_TRACKING, entries })

describe('dayLines', () => {
  it('shows a planned meal without journal line as one part, live', () => {
    const lines = dayLines(EMPTY_TRACKING, week(slot('a', '2026-12-08')), '2026-12-08', RECIPES, FOODS)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ id: 'slot:a', slotId: 'a', portions: 1, kcal: 500, protein: 50, manual: false, incomplete: false })
  })

  it('uses the journal line of a planned meal instead of the meal', () => {
    const lines = dayLines(state(entry({ id: slotEntryId('a'), slotId: 'a', recipeId: 'r', portions: 0.5 })), week(slot('a', '2026-12-08')), '2026-12-08', RECIPES, FOODS)
    expect(lines.map((l) => [l.id, l.kcal])).toEqual([['slot:a', 250]])
  })

  it('hides a planned meal whose journal line is deleted', () => {
    const s = state(entry({ id: 'slot:a', slotId: 'a', recipeId: 'r', deletedAt: '2026-12-08T11:00:00.000Z' }))
    expect(dayLines(s, week(slot('a', '2026-12-08')), '2026-12-08', RECIPES, FOODS)).toEqual([])
  })

  it('shows a hand entry, incomplete when its macros are blank', () => {
    const s = state(entry({ id: 'm', moment: 'petit-dej', name: 'Café au lait', perPortion: { kcal: 320 } }))
    expect(dayLines(s, week(), '2026-12-08', RECIPES, FOODS)[0]).toMatchObject({ manual: true, kcal: 320, incomplete: true })
  })

  it('sorts lines by moment, then in the order they were added', () => {
    const s = state(
      entry({ id: 'e', moment: 'en-cas', perPortion: { kcal: 1, protein: 0, carbs: 0, fat: 0 } }),
      entry({ id: 'p1', moment: 'petit-dej', perPortion: { kcal: 1, protein: 0, carbs: 0, fat: 0 } }),
      entry({ id: 'p2', moment: 'petit-dej', perPortion: { kcal: 1, protein: 0, carbs: 0, fat: 0 } }),
    )
    expect(dayLines(s, week(slot('a', '2026-12-08', 'soir')), '2026-12-08', RECIPES, FOODS).map((l) => l.id)).toEqual(['p1', 'p2', 'slot:a', 'e'])
  })

  it('keeps a frozen line of a deleted recipe, and marks an unfrozen one as unknown', () => {
    const s = state(
      entry({ id: 'f', recipeId: 'gone', name: 'Vieux plat', perPortion: { kcal: 400, protein: 1, carbs: 1, fat: 1 } }),
      entry({ id: 'u', recipeId: 'gone', name: 'Autre plat' }),
    )
    const lines = dayLines(s, week(), '2026-12-08', RECIPES, FOODS)
    expect(lines[0]).toMatchObject({ name: 'Vieux plat', kcal: 400, incomplete: false })
    expect(lines[1]).toMatchObject({ name: 'Autre plat', incomplete: true })
    expect(lines[1].kcal).toBeUndefined()
  })
})

describe('dayTotals', () => {
  it('adds the lines, tells when it is approximate and when nothing was eaten', () => {
    const s = state(entry({ id: 'm', moment: 'petit-dej', perPortion: { kcal: 320 } }))
    const totals = dayTotals(dayLines(s, week(slot('a', '2026-12-08')), '2026-12-08', RECIPES, FOODS))
    expect(totals).toMatchObject({ kcal: 820, protein: 50, approx: true, eaten: true })
    expect(dayTotals([]).eaten).toBe(false)
    const none = state(entry({ id: 'slot:a', slotId: 'a', recipeId: 'r', portions: 0 }))
    expect(dayTotals(dayLines(none, week(slot('a', '2026-12-08')), '2026-12-08', RECIPES, FOODS)).eaten).toBe(false)
  })
})

describe('copyPastDays', () => {
  const today = '2026-12-08'

  it('copies the planned meals of past days with their values, as an old version', () => {
    const next = copyPastDays(EMPTY_TRACKING, week(slot('a', '2026-12-07'), slot('b', today)), today, RECIPES, FOODS)
    expect(next.entries).toEqual([
      {
        id: 'slot:a',
        date: '2026-12-07',
        moment: 'midi',
        slotId: 'a',
        recipeId: 'r',
        name: 'Gratin',
        portions: 1,
        perPortion: { kcal: 500, protein: 50, carbs: 25, fat: 10 },
        updatedAt: COPY_STAMP,
      },
    ])
  })

  it('never brings back a deleted line nor changes a frozen one', () => {
    const deleted = entry({ id: 'slot:a', slotId: 'a', date: '2026-12-07', deletedAt: '2026-12-07T20:00:00.000Z' })
    const frozen = entry({ id: 'slot:b', slotId: 'b', date: '2026-12-07', recipeId: 'r', perPortion: { kcal: 1, protein: 0, carbs: 0, fat: 0 } })
    const s = state(deleted, frozen)
    expect(copyPastDays(s, week(slot('a', '2026-12-07'), slot('b', '2026-12-07')), today, RECIPES, FOODS)).toEqual(s)
  })

  it('freezes a past live line 1 ms after its own stamp, the same way twice', () => {
    const live = entry({ id: 'slot:a', slotId: 'a', date: '2026-12-07', recipeId: 'r', portions: 0.5, updatedAt: '2026-12-07T21:00:00.000Z' })
    const once = copyPastDays(state(live), week(slot('a', '2026-12-07')), today, RECIPES, FOODS)
    expect(once.entries[0]).toMatchObject({ portions: 0.5, perPortion: { kcal: 500 }, updatedAt: '2026-12-07T21:00:00.001Z' })
    expect(copyPastDays(once, week(slot('a', '2026-12-07')), today, RECIPES, FOODS)).toEqual(once)
  })

  it('leaves today and a line whose recipe is gone untouched', () => {
    const gone = entry({ id: 'x', date: '2026-12-07', recipeId: 'gone' })
    const s = state(gone)
    expect(copyPastDays(s, week(), today, RECIPES, FOODS)).toEqual(s)
  })
})

describe('a planned meal removed from the planning', () => {
  const removed = { ...slot('a', '2026-12-07'), deletedAt: '2026-12-07T18:00:00.000Z' }
  const changed = entry({ id: 'slot:a', slotId: 'a', recipeId: 'r', date: '2026-12-07', portions: 2, updatedAt: '2026-12-07T12:00:00.000Z' })

  it('disappears from the day even if its part was changed before', () => {
    expect(dayLines(state(changed), week(removed), '2026-12-07', RECIPES, FOODS)).toEqual([])
  })

  it('is retired from the journal the same way on every device, and a frozen one stays', () => {
    const next = copyPastDays(state(changed), week(removed), '2026-12-08', RECIPES, FOODS)
    expect(next.entries[0]).toMatchObject({ deletedAt: '2026-12-07T12:00:00.001Z', updatedAt: '2026-12-07T12:00:00.001Z' })
    const frozen = { ...changed, perPortion: { kcal: 500, protein: 50, carbs: 25, fat: 10 } }
    expect(copyPastDays(state(frozen), week(removed), '2026-12-08', RECIPES, FOODS).entries).toEqual([frozen])
  })
})

describe('a meal changed for one day', () => {
  const half = { ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 }

  it('computes a modified planned meal from its own ingredients and marks it', () => {
    const lines = dayLines(EMPTY_TRACKING, week({ ...slot('a', '2026-12-08'), ...half }), '2026-12-08', RECIPES, FOODS)
    expect(lines[0]).toMatchObject({ kcal: 250, modified: true })
    expect(dayLines(EMPTY_TRACKING, week(slot('a', '2026-12-08')), '2026-12-08', RECIPES, FOODS)[0].modified).toBe(false)
  })

  it('keeps a modified meal when the recipe changes afterwards', () => {
    const changed = new Map([[R.id, { ...R, ingredients: [{ ...R.ingredients[0], quantity: 4000 }] }]])
    expect(dayLines(EMPTY_TRACKING, week({ ...slot('a', '2026-12-08'), ...half }), '2026-12-08', changed, FOODS)[0].kcal).toBe(250)
  })

  it('follows the slot change for a journal line whose part was changed', () => {
    const e = entry({ id: 'slot:a', slotId: 'a', recipeId: 'r', portions: 2 })
    expect(dayLines(state(e), week({ ...slot('a', '2026-12-08'), ...half }), '2026-12-08', RECIPES, FOODS)[0]).toMatchObject({ kcal: 500, modified: true })
  })

  it('freezes a past modified meal with its modified values, its own copy and the stamp of the change', () => {
    const changed = { ...slot('a', '2026-12-07'), ...half, updatedAt: '2026-12-07T20:00:00.000Z' }
    const next = copyPastDays(EMPTY_TRACKING, week(changed), '2026-12-08', RECIPES, FOODS)
    expect(next.entries[0].perPortion).toMatchObject({ kcal: 250 })
    expect(next.entries[0]).toMatchObject(half)
    // Plus récente qu'une copie faite sur un appareil qui n'avait pas encore la modification.
    expect(next.entries[0].updatedAt).toBe(changed.updatedAt)
    // Le créneau parti de la Semaine, la ligne reste modifiée.
    expect(dayLines(next, week(), '2026-12-07', RECIPES, FOODS)[0]).toMatchObject({ kcal: 250, modified: true })
  })

  it('ignores the change of a deleted slot', () => {
    const e = entry({ id: 'slot:a', slotId: 'a', recipeId: 'r', perPortion: { kcal: 500 } })
    const gone = { ...slot('a', '2026-12-08'), ...half, deletedAt: '2026-12-08T09:00:00.000Z' }
    expect(dayLines(state(e), week(gone), '2026-12-08', RECIPES, FOODS)[0].modified).toBe(false)
  })

  it('computes a hand-added recipe line from its own ingredients', () => {
    const e = entry({ id: 'x', recipeId: 'r', ...half })
    expect(dayLines(state(e), week(), '2026-12-08', RECIPES, FOODS)[0]).toMatchObject({ kcal: 250, modified: true })
  })

  it('carries the food of a food line', () => {
    const food = { code: 'f', quantity: 50, unit: 'g' as const }
    const e = entry({ id: 'p', name: 'Pâtes', food, perPortion: { kcal: 50, protein: 5, carbs: 2.5, fat: 1 } })
    expect(dayLines(state(e), week(), '2026-12-08', RECIPES, FOODS)[0]).toMatchObject({ food, manual: true, kcal: 50, modified: false })
  })
})
