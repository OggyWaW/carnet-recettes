import { searchFoods } from './search'
import type { Food } from './types'

const f = (code: string, name: string): Food => ({ code, name, group: 'g', kcal: 0, protein: 0, carbs: 0, fat: 0 })

const FOODS = [
  f('1', 'Lasagnes aux épinards'),
  f('2', 'Épinard, surgelé, cuit'),
  f('3', 'Épinard, cru'),
  f('4', 'Œuf, cru'),
  f('5', 'Pois chiche, appertisé, égoutté'),
  f('6', 'Petit pois, cru'),
  f('7', 'Sel blanc'),
]

const names = (r: Food[]) => r.map((x) => x.name)

describe('searchFoods', () => {
  it('ignores accents and case, starts-with first then shortest', () => {
    expect(names(searchFoods(FOODS, 'epin'))).toEqual([
      'Épinard, cru',
      'Épinard, surgelé, cuit',
      'Lasagnes aux épinards',
    ])
  })

  it('matches ligatures', () => {
    expect(names(searchFoods(FOODS, 'oeuf'))).toEqual(['Œuf, cru'])
  })

  it('requires every word of the query', () => {
    expect(names(searchFoods(FOODS, 'pois chiche'))).toEqual(['Pois chiche, appertisé, égoutté'])
  })

  it('ranks a word-start match before a substring match', () => {
    expect(names(searchFoods(FOODS, 'pois'))).toEqual(['Pois chiche, appertisé, égoutté', 'Petit pois, cru'])
  })

  it('returns nothing for a blank query and respects the limit', () => {
    expect(searchFoods(FOODS, '  ')).toEqual([])
    expect(searchFoods(FOODS, 'e', 2)).toHaveLength(2)
  })
})
