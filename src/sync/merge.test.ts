import { COPY_STAMP } from '../domain/tracking'
import { CURRY } from '../domain/__fixtures__/curry'
import type { ShoppingState } from '../domain/shopping'
import type { PlannedSlot } from '../domain/week'
import { mergeRecipes, mergeShopping, mergeTracking, mergeWeek } from './merge'

const at = (h: number) => `2026-12-07T${String(h).padStart(2, '0')}:00:00.000Z`
const curry = (h: number, extra: object = {}) => ({ ...CURRY, updatedAt: at(h), ...extra })

describe('mergeRecipes', () => {
  it('keeps the most recent version of each recipe', () => {
    expect(mergeRecipes([curry(10, { name: 'local' })], [curry(9, { name: 'distant' })])[0].name).toBe('local')
    expect(mergeRecipes([curry(9, { name: 'local' })], [curry(10, { name: 'distant' })])[0].name).toBe('distant')
  })

  it('does not bring back a recipe deleted more recently', () => {
    const merged = mergeRecipes([curry(11, { deletedAt: at(11) })], [curry(10, { name: 'modifiée ailleurs' })])
    expect(merged).toHaveLength(1)
    expect(merged[0].deletedAt).toBe(at(11))
  })

  it('adds recipes known on one side only', () => {
    const merged = mergeRecipes([curry(10)], [{ ...curry(9), id: 'autre' }])
    expect(merged.map((r) => r.id).sort()).toEqual(['autre', 'curry'])
  })

  it('keeps fields unknown to older versions', () => {
    expect(mergeRecipes([], [curry(10, { sourceUrl: 'https://x' })])[0].sourceUrl).toBe('https://x')
  })
})

describe('mergeShopping', () => {
  it('keeps a check made on the phone and a recipe added on the PC', () => {
    const phone: ShoppingState = {
      entries: [{ recipeId: 'curry', servings: 4, updatedAt: at(9) }],
      checked: [{ key: 'f-pois|g', done: true, updatedAt: at(11) }],
    }
    const pc: ShoppingState = {
      entries: [
        { recipeId: 'curry', servings: 4, updatedAt: at(9) },
        { recipeId: 'salade', servings: 2, updatedAt: at(10) },
      ],
      checked: [{ key: 'f-pois|g', done: false, updatedAt: at(8) }],
    }
    const merged = mergeShopping(phone, pc)
    expect(merged.entries.map((e) => e.recipeId).sort()).toEqual(['curry', 'salade'])
    expect(merged.checked).toEqual([{ key: 'f-pois|g', done: true, updatedAt: at(11) }])
  })

  it('keeps the most recent servings and removals', () => {
    const local: ShoppingState = { entries: [{ recipeId: 'curry', servings: 6, updatedAt: at(12) }], checked: [] }
    const remote: ShoppingState = {
      entries: [{ recipeId: 'curry', servings: 4, updatedAt: at(11), deletedAt: at(11) }],
      checked: [],
    }
    expect(mergeShopping(local, remote).entries).toEqual(local.entries)
    expect(mergeShopping({ ...remote, entries: [{ ...remote.entries[0], updatedAt: at(13), deletedAt: at(13) }] }, local).entries[0].deletedAt).toBe(at(13))
  })
})

describe('mergeWeek', () => {
  const slot = (id: string, date: string, h: number, extra: Partial<PlannedSlot> = {}): PlannedSlot => ({
    id, date, meal: 'soir', recipeId: 'curry', servings: 4, updatedAt: at(h), ...extra,
  })

  it('keeps the most recent version of each slot, from both sides', () => {
    const local = { slots: [slot('a', '2026-12-08', 10, { servings: 2 }), slot('b', '2026-12-09', 9)] }
    const remote = { slots: [slot('a', '2026-12-08', 9, { servings: 6 }), slot('c', '2026-12-10', 9)] }
    const merged = mergeWeek(local, remote, '2026-12-07')
    expect(merged.slots.map((s) => s.id).sort()).toEqual(['a', 'b', 'c'])
    expect(merged.slots.find((s) => s.id === 'a')?.servings).toBe(2)
  })

  it('drops slots older than 21 days on both sides', () => {
    const merged = mergeWeek({ slots: [slot('old-local', '2026-11-15', 9)] }, { slots: [slot('old', '2026-11-15', 9), slot('ok', '2026-11-16', 9)] }, '2026-12-07')
    expect(merged.slots.map((s) => s.id)).toEqual(['ok'])
  })
})

describe('mergeTracking', () => {
  const profile = (h: number) => ({ goal: 'garder' as const, kcalTarget: { mode: 'calc' as const }, heightCm: h, updatedAt: `2026-12-07T${h - 170}:00:00.000Z` })
  const line = (portions: number, updatedAt: string) => ({ id: 'slot:a', slotId: 'a', date: '2026-12-06', moment: 'soir' as const, name: 'Curry', portions, updatedAt })

  it('keeps the newest profile whole, or the only one', () => {
    expect(mergeTracking({ weights: [], entries: [], profile: profile(180) }, { weights: [], entries: [], profile: profile(181) }).profile?.heightCm).toBe(181)
    expect(mergeTracking({ weights: [], entries: [] }, { weights: [], entries: [], profile: profile(180) }).profile?.heightCm).toBe(180)
  })

  it('lets a real change beat a copy of the planning, on either side', () => {
    const copy = line(1, COPY_STAMP)
    const half = line(0.5, '2026-12-07T09:00:00.000Z')
    expect(mergeTracking({ weights: [], entries: [half] }, { weights: [], entries: [copy] }).entries).toEqual([half])
    expect(mergeTracking({ weights: [], entries: [copy] }, { weights: [], entries: [half] }).entries).toEqual([half])
  })

  it('merges weigh-ins by day', () => {
    const w = (kg: number, h: number) => ({ id: '2026-12-07', date: '2026-12-07', kg, updatedAt: `2026-12-07T${h}:00:00.000Z` })
    expect(mergeTracking({ weights: [w(78, 10)], entries: [] }, { weights: [w(79, 11)], entries: [] }).weights).toEqual([w(79, 11)])
  })
})

it('settles a tie between two tracking versions the same way on both devices', () => {
  const a = { id: 'slot:a', slotId: 'a', date: '2026-12-06', moment: 'soir' as const, name: 'Curry', portions: 1, perPortion: { kcal: 500 }, updatedAt: COPY_STAMP }
  const b = { ...a, perPortion: { kcal: 620 } }
  const one = mergeTracking({ weights: [], entries: [a] }, { weights: [], entries: [b] }).entries
  const other = mergeTracking({ weights: [], entries: [b] }, { weights: [], entries: [a] }).entries
  expect(one).toEqual(other)
})
