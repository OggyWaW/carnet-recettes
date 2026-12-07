import { CURRY } from '../domain/__fixtures__/curry'
import type { ShoppingState } from '../domain/shopping'
import { mergeRecipes, mergeShopping } from './merge'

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
