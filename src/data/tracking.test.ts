import { CURRY } from '../domain/__fixtures__/curry'
import { FOOD_MAP } from '../domain/__fixtures__/foods'
import type { DayLine } from '../domain/tracking'
import { onLocalChange } from './changes'
import { db } from './db'
import { loadFoods } from './foods'
import {
  addFoodEntry,
  addManualEntry,
  updateManualEntry,
  getTracking,
  recentManualEntries,
  removeWeight,
  runJournalCopy,
  saveWeight,
  setPortions,
} from './tracking'
import { planRecipe } from './week'

vi.mock('./foods', () => ({ loadFoods: vi.fn() }))

const slotLine: DayLine = { id: 'slot:a', slotId: 'a', recipeId: 'curry', moment: 'midi', name: 'Curry', portions: 1, manual: false, modified: false, incomplete: false }

describe('tracking storage', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12))
    await db.meta.clear()
    await db.recipes.clear()
    await db.recipes.put(CURRY)
    vi.mocked(loadFoods).mockResolvedValue(FOOD_MAP)
  })
  afterEach(() => vi.useRealTimers())

  it('replaces a food line by a hand entry without keeping both', async () => {
    await addFoodEntry({ date: '2026-12-08', moment: 'soir', name: 'Pâtes', food: { code: 'x', quantity: 50, unit: 'g' }, values: { kcal: 80 } })
    const [food] = (await getTracking()).entries
    await updateManualEntry(food.id, { name: 'Pâtes maison', values: { kcal: 120 } })
    const live = (await getTracking()).entries.filter((e) => !e.deletedAt)
    expect(live).toHaveLength(1)
    expect(live[0]).toMatchObject({ name: 'Pâtes maison', perPortion: { kcal: 120 } })
    expect(live[0]).not.toHaveProperty('food')
  })

  it('gives a planned meal its journal line when its part changes', async () => {
    await setPortions(slotLine, '2026-12-08', 0.5)
    const [first] = (await getTracking()).entries
    expect(first).toMatchObject({ id: 'slot:a', slotId: 'a', recipeId: 'curry', moment: 'midi', name: 'Curry', portions: 0.5, date: '2026-12-08' })
    await setPortions(slotLine, '2026-12-08', 2)
    const [second] = (await getTracking()).entries
    expect(second.portions).toBe(2)
    expect(second.updatedAt > first.updatedAt).toBe(true)
  })

  it('keeps one weigh-in per day and moves it when its date changes', async () => {
    await saveWeight('2026-12-08', 78.4)
    await saveWeight('2026-12-08', 78.1)
    expect((await getTracking()).weights.map((w) => [w.id, w.kg, !!w.deletedAt])).toEqual([['2026-12-08', 78.1, false]])
    await saveWeight('2026-12-07', 78.1, '2026-12-08')
    const moved = (await getTracking()).weights
    expect(moved.find((w) => w.id === '2026-12-08')?.deletedAt).toBeDefined()
    expect(moved.find((w) => w.id === '2026-12-07')?.deletedAt).toBeUndefined()
    await removeWeight('2026-12-07')
    await saveWeight('2026-12-07', 77.9)
    const back = (await getTracking()).weights.find((w) => w.id === '2026-12-07')
    expect(back?.kg).toBe(77.9)
    expect(back?.deletedAt).toBeUndefined()
  })

  it('refuses a weight out of range or in the future', async () => {
    await expect(saveWeight('2026-12-08', 25)).rejects.toThrow()
    await expect(saveWeight('2026-12-09', 78)).rejects.toThrow()
  })

  it('lists the 8 latest hand entries once each', async () => {
    for (let i = 0; i < 10; i++) {
      await addManualEntry({ date: `2026-12-0${(i % 8) + 1}`, moment: 'petit-dej', name: `Plat ${i}`, values: { kcal: 100 } })
    }
    await addManualEntry({ date: '2026-12-08', moment: 'petit-dej', name: 'Café au lait', values: { kcal: 320 } })
    await addManualEntry({ date: '2026-12-08', moment: 'petit-dej', name: 'café au lait', values: { kcal: 300 } })
    const recents = recentManualEntries(await getTracking())
    expect(recents).toHaveLength(8)
    expect(recents.filter((e) => e.name.toLowerCase() === 'café au lait')).toHaveLength(1)
    expect(recents[0].name).toBe('café au lait')
  })

  it('copies yesterday’s planned meal, and does nothing without the food table', async () => {
    await planRecipe({ date: '2026-12-07', meal: 'soir', recipeId: 'curry', servings: 4 })
    vi.mocked(loadFoods).mockRejectedValueOnce(new Error('hors ligne'))
    await expect(runJournalCopy('2026-12-08')).rejects.toThrow()
    expect((await getTracking()).entries).toEqual([])
    await runJournalCopy('2026-12-08')
    expect((await getTracking()).entries).toMatchObject([{ date: '2026-12-07', moment: 'soir', recipeId: 'curry', portions: 1 }])
  })

  it('tells the sync about user changes, not about the automatic copy', async () => {
    const heard = vi.fn()
    const stop = onLocalChange(heard)
    await planRecipe({ date: '2026-12-07', meal: 'soir', recipeId: 'curry', servings: 4 })
    heard.mockClear()
    await runJournalCopy('2026-12-08')
    expect(heard).not.toHaveBeenCalled()
    await saveWeight('2026-12-08', 78)
    expect(heard).toHaveBeenCalledTimes(1)
    stop()
  })
})
