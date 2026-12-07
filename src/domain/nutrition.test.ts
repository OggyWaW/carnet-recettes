import { CURRY } from './__fixtures__/curry'
import { FOOD_MAP } from './__fixtures__/foods'
import { computeNutrition } from './nutrition'

describe('computeNutrition', () => {
  it('computes the curry per serving', () => {
    const { total, perServing, missing } = computeNutrition(CURRY, FOOD_MAP)
    expect(missing).toEqual([])
    expect(perServing.kcal).toBeGreaterThanOrEqual(615)
    expect(perServing.kcal).toBeLessThanOrEqual(625)
    expect(perServing.protein).toBeCloseTo(19.5, 0)
    expect(perServing.carbs).toBeCloseTo(83, 0)
    expect(perServing.fat).toBeCloseTo(23.5, 0)
    expect(total.kcal).toBeCloseTo(perServing.kcal * 4)
  })

  it('lists lines without food and computes the rest', () => {
    const recipe = {
      ...CURRY,
      ingredients: [...CURRY.ingredients, { id: 'z', label: 'Coriandre', quantity: 10, unit: 'g' as const }],
    }
    const full = computeNutrition(CURRY, FOOD_MAP)
    const partial = computeNutrition(recipe, FOOD_MAP)
    expect(partial.missing).toEqual(['Coriandre'])
    expect(partial.total.kcal).toBeCloseTo(full.total.kcal)
  })

  it('lists pieces without known weight', () => {
    const recipe = {
      ...CURRY,
      ingredients: [{ id: 'r', label: 'Riz', quantity: 1, unit: 'piece' as const, ciqualCode: 'f-riz' }],
    }
    expect(computeNutrition(recipe, FOOD_MAP).missing).toEqual(['Riz'])
  })

  it('lists lines whose food code is unknown', () => {
    const recipe = {
      ...CURRY,
      ingredients: [{ id: 'q', label: 'Mystère', quantity: 50, unit: 'g' as const, ciqualCode: 'inconnu' }],
    }
    const r = computeNutrition(recipe, FOOD_MAP)
    expect(r.missing).toEqual(['Mystère'])
    expect(r.total.kcal).toBe(0)
  })

  it('treats servings below 1 as 1', () => {
    const r = computeNutrition({ ...CURRY, servings: 0 }, FOOD_MAP)
    expect(r.perServing.kcal).toBeCloseTo(r.total.kcal)
  })
})
