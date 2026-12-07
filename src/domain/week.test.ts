import { CURRY } from './__fixtures__/curry'
import type { Recipe } from './types'
import {
  addDays,
  addSlot,
  courseOf,
  dayLabel,
  EMPTY_WEEK,
  localDate,
  longDayLabel,
  mealSummary,
  pruneSlots,
  rangeTitle,
  recentRecipeIds,
  removeSlot,
  setSlotServings,
  slotsAt,
  weekDays,
  weekStart,
  weekTitle,
  weekTotals,
  type PlannedSlot,
} from './week'

const NOW = Date.parse('2026-12-08T12:00:00.000Z')
const recipes = (...list: Recipe[]) => new Map(list.map((r) => [r.id, r]))
const slot = (id: string, date: string, meal: 'midi' | 'soir', recipeId: string, servings: number): PlannedSlot => ({
  id,
  date,
  meal,
  recipeId,
  servings,
  updatedAt: '2026-12-01T10:00:00.000Z',
})

describe('dates', () => {
  it('reads the local day, even just after midnight', () => {
    expect(localDate(new Date(2026, 11, 7, 0, 30))).toBe('2026-12-07')
    expect(localDate(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07')
  })

  it('adds days across months, years and summer time', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(addDays('2026-12-07', -21)).toBe('2026-11-16')
  })

  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-07')).toBe('2026-12-07')
    expect(weekStart('2026-12-13')).toBe('2026-12-07')
    expect(weekStart('2027-01-03')).toBe('2026-12-28')
    expect(weekDays('2026-12-28')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ])
  })

  it('writes days and weeks in French', () => {
    expect(weekTitle('2026-12-28')).toBe('Semaine du 28 décembre')
    expect(dayLabel('2026-12-07')).toBe('Lundi 7')
    expect(longDayLabel('2026-12-07')).toBe('lundi 7 décembre')
  })
})

describe('slots', () => {
  it('keeps only the last 21 days', () => {
    const kept = pruneSlots([slot('a', '2026-12-08', 'midi', 'curry', 2), slot('b', '2026-12-07', 'midi', 'curry', 2)], '2026-12-29')
    expect(kept.map((s) => s.id)).toEqual(['a'])
  })

  it('adds a slot, then removes it logically', () => {
    const added = addSlot(EMPTY_WEEK, { date: '2026-12-08', meal: 'soir', recipeId: 'curry', servings: 4 }, 's1', NOW)
    expect(slotsAt(added, '2026-12-08', 'soir', recipes(CURRY)).map((x) => x.slot.servings)).toEqual([4])
    const removed = removeSlot(added, 's1', NOW)
    const [s] = removed.slots
    expect(s.deletedAt).toBeDefined()
    expect(s.updatedAt > added.slots[0].updatedAt).toBe(true)
    expect(slotsAt(removed, '2026-12-08', 'soir', recipes(CURRY))).toEqual([])
  })

  it('hides slots whose recipe is deleted or unknown', () => {
    const state = { slots: [slot('a', '2026-12-08', 'midi', 'curry', 2), slot('b', '2026-12-08', 'midi', 'inconnue', 2)] }
    expect(slotsAt(state, '2026-12-08', 'midi', recipes({ ...CURRY, deletedAt: '2026-12-02T10:00:00.000Z' }))).toEqual([])
    expect(slotsAt(state, '2026-12-08', 'midi', recipes(CURRY)).map((x) => x.recipe.id)).toEqual(['curry'])
  })
})

describe('meals', () => {
  const r = (id: string, tags: string[], deletedAt?: string): Recipe => ({ ...CURRY, id, name: id, tags, deletedAt })

  it('orders a meal: apéro, entrée, plat, dessert, then untyped, else by adding order', () => {
    const list = recipes(r('d', ['Dessert']), r('p', ['Plat']), r('x', []), r('e', ['Entrée']), r('a', ['Apéro']), r('p2', ['Plat']))
    const state = { slots: ['d', 'p', 'x', 'e', 'a', 'p2'].map((id, i) => slot(`s${i}`, '2026-12-09', 'soir', id, 2)) }
    expect(slotsAt(state, '2026-12-09', 'soir', list).map((i) => i.recipe.id)).toEqual(['a', 'e', 'p', 'p2', 'd', 'x'])
  })

  it('reads the course of a recipe', () => {
    expect(courseOf(r('a', ['Végé', 'Dessert']))).toBe('Dessert')
    expect(courseOf(r('b', ['Apéro', 'Entrée']))).toBe('Apéro')
    expect(courseOf(r('c', ['Végé']))).toBeNull()
  })

  it('changes the servings of a slot and bumps its time', () => {
    const next = setSlotServings({ slots: [slot('s1', '2026-12-09', 'soir', 'curry', 2)] }, 's1', 5, NOW)
    expect(next.slots[0].servings).toBe(5)
    expect(next.slots[0].updatedAt > '2026-12-01T10:00:00.000Z').toBe(true)
    expect(setSlotServings(next, 's1', 40, NOW).slots[0].servings).toBe(12)
    expect(setSlotServings(next, 's1', 0, NOW).slots[0].servings).toBe(1)
  })

  it('lists recently planned recipes, newest first, distinct, without deleted recipes', () => {
    const list = recipes(r('a', ['Plat']), r('b', ['Plat']), r('gone', ['Plat'], '2026-12-05T00:00:00.000Z'))
    const s = (id: string, recipeId: string, at: string, deletedAt?: string): PlannedSlot => ({
      ...slot(id, '2026-12-09', 'soir', recipeId, 2),
      updatedAt: at,
      deletedAt,
    })
    const state = {
      slots: [
        s('1', 'a', '2026-12-01T00:00:00.000Z'),
        s('2', 'gone', '2026-12-04T00:00:00.000Z'),
        s('3', 'b', '2026-12-02T00:00:00.000Z', '2026-12-02T00:00:00.000Z'),
        s('4', 'a', '2026-12-03T00:00:00.000Z'),
      ],
    }
    expect(recentRecipeIds(state, list)).toEqual(['a', 'b'])
    expect(recentRecipeIds(state, list, 1)).toEqual(['a'])
  })

  it('sums up a meal by its main dish', () => {
    expect(mealSummary([])).toBeNull()
    expect(
      mealSummary([{ recipe: r('Salade', ['Entrée']) }, { recipe: r('Carbonara', ['Plat']) }, { recipe: r('Fruits', ['Dessert']) }]),
    ).toEqual({ name: 'Carbonara', more: 2 })
    expect(mealSummary([{ recipe: r('Salade', ['Entrée']) }])).toEqual({ name: 'Salade', more: 0 })
  })
})

describe('weekTotals', () => {
  const other: Recipe = { ...CURRY, id: 'soupe', name: 'Soupe' }

  it('adds the servings of each recipe from today to Sunday', () => {
    const state = {
      slots: [
        slot('past', '2026-12-07', 'soir', 'curry', 8),
        slot('today', '2026-12-08', 'midi', 'curry', 2),
        slot('thu', '2026-12-10', 'soir', 'curry', 4),
        slot('sun', '2026-12-13', 'soir', 'soupe', 3),
        slot('next', '2026-12-14', 'midi', 'soupe', 9),
        slot('gone', '2026-12-09', 'midi', 'soupe', 9),
      ],
    }
    state.slots[5] = { ...state.slots[5], deletedAt: '2026-12-02T10:00:00.000Z' }
    expect(weekTotals(state, '2026-12-07', '2026-12-08', recipes(CURRY, other))).toEqual(new Map([['curry', 6], ['soupe', 3]]))
  })

  it('covers as many days as shown', () => {
    const state = { slots: [slot('a', '2026-12-16', 'midi', 'curry', 2), slot('b', '2026-12-17', 'midi', 'curry', 3)] }
    expect(weekTotals(state, '2026-12-07', '2026-12-07', recipes(CURRY), 10)).toEqual(new Map([['curry', 2]]))
  })

  it('titles a range of days', () => {
    expect(rangeTitle('2026-12-07')).toBe('7 → 16 déc.')
    expect(rangeTitle('2026-11-28')).toBe('28 nov. → 7 déc.')
  })

  it('leaves out deleted recipes and a week already over', () => {
    const state = { slots: [slot('a', '2026-12-09', 'midi', 'curry', 2)] }
    expect(weekTotals(state, '2026-12-07', '2026-12-08', recipes({ ...CURRY, deletedAt: '2026-12-02T10:00:00.000Z' })).size).toBe(0)
    expect(weekTotals(state, '2026-11-30', '2026-12-08', recipes(CURRY)).size).toBe(0)
  })
})
