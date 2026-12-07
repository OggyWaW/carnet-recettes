import { CURRY } from './__fixtures__/curry'
import { allTags, filterRecipes } from './filter'
import type { Recipe } from './types'

const r = (id: string, name: string, over: Partial<Recipe> = {}): Recipe => ({ ...CURRY, id, name, ...over })

const RECIPES = [
  CURRY,
  r('cookies', 'Cookies chocolat noisette', {
    tags: ['Dessert'],
    status: 'a-tester',
    ingredients: [{ id: 'c1', label: 'Chocolat noir', quantity: 150, unit: 'g' }],
  }),
  r('veloute', 'Velouté de butternut', { tags: ['Végé', 'Soupe'], ingredients: [] }),
]

const ids = (list: Recipe[]) => list.map((x) => x.id)

describe('filterRecipes', () => {
  it('finds a recipe through an ingredient, ignoring accents', () => {
    expect(ids(filterRecipes(RECIPES, 'pois chiche', null, null))).toEqual(['curry'])
    expect(ids(filterRecipes(RECIPES, 'EPINARDS', null, null))).toEqual(['curry'])
  })

  it('finds by name', () => {
    expect(ids(filterRecipes(RECIPES, 'veloute', null, null))).toEqual(['veloute'])
  })

  it('filters by tag and status together', () => {
    expect(ids(filterRecipes(RECIPES, '', 'Végé', null))).toEqual(['curry', 'veloute'])
    expect(ids(filterRecipes(RECIPES, '', null, 'a-tester'))).toEqual(['cookies'])
    expect(ids(filterRecipes(RECIPES, '', 'Végé', 'a-tester'))).toEqual([])
  })

  it('returns everything for a blank query and no filter', () => {
    expect(filterRecipes(RECIPES, '  ', null, null)).toHaveLength(3)
  })
})

describe('allTags', () => {
  it('lists distinct tags in French order', () => {
    expect(allTags(RECIPES)).toEqual(['Dessert', 'Plat', 'Soupe', 'Végé'])
  })
})
