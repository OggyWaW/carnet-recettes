import { CURRY } from './__fixtures__/curry'
import { foodValues, mealChangeOf, mealRecipe, portionValues } from './meal'
import type { Food, Recipe } from './types'

const FOODS = new Map<string, Food>([['f', { code: 'f', name: 'Test', group: 'x', kcal: 100, protein: 10, carbs: 5, fat: 2 }]])
const R: Recipe = { ...CURRY, id: 'r', name: 'Gratin', servings: 2, ingredients: [{ id: 'i', label: 'Test', quantity: 1000, unit: 'g', ciqualCode: 'f' }] }

describe('meal', () => {
  it('replaces the ingredients and the base servings only when both are set', () => {
    const change = { ingredients: [{ ...R.ingredients[0], quantity: 500 }], baseServings: 2 }
    expect(mealRecipe(R, change)).toMatchObject({ id: 'r', name: 'Gratin', servings: 2, ingredients: change.ingredients })
    expect(mealRecipe(R, undefined)).toBe(R)
    expect(mealChangeOf({ ingredients: [] })).toBeUndefined()
    expect(mealChangeOf({ ingredients: [], baseServings: 4 })).toEqual({ ingredients: [], baseServings: 4 })
    expect(mealChangeOf(undefined)).toBeUndefined()
  })

  it('computes one portion of a recipe, or nothing without recipe or table', () => {
    expect(portionValues(R, FOODS)).toEqual({ values: { kcal: 500, protein: 50, carbs: 25, fat: 10 }, incomplete: false })
    expect(portionValues(undefined, FOODS)).toBeUndefined()
    expect(portionValues(R, undefined)).toBeUndefined()
  })

  it('computes one portion of a food', () => {
    expect(foodValues({ code: 'f', quantity: 50, unit: 'g' }, 'Test', FOODS)).toEqual({ values: { kcal: 50, protein: 5, carbs: 2.5, fat: 1 }, incomplete: false })
    expect(foodValues({ code: 'f', quantity: 2, unit: 'piece', gramsPerUnit: 25 }, 'Test', FOODS)?.values.kcal).toBe(50)
    expect(foodValues({ code: 'f', quantity: 1, unit: 'piece' }, 'Test', FOODS)).toBeUndefined()
    expect(foodValues({ code: 'inconnu', quantity: 50, unit: 'g' }, 'X', FOODS)).toBeUndefined()
  })
})
