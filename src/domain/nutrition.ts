import { toGrams } from './units'
import type { Food, Macros, NutritionResult, Recipe } from './types'

const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

/** Totaux et valeurs par part ; les lignes non calculables sont listées dans `missing`. */
export function computeNutrition(recipe: Recipe, foods: Map<string, Food>): NutritionResult {
  const total = { ...ZERO }
  const missing: string[] = []

  for (const line of recipe.ingredients) {
    const food = line.ciqualCode ? foods.get(line.ciqualCode) : undefined
    const grams = food ? toGrams(line, food) : null
    if (!food || grams === null) {
      missing.push(line.label)
      continue
    }
    const f = grams / 100
    total.kcal += food.kcal * f
    total.protein += food.protein * f
    total.carbs += food.carbs * f
    total.fat += food.fat * f
  }

  const servings = Math.max(1, recipe.servings)
  const perServing: Macros = {
    kcal: total.kcal / servings,
    protein: total.protein / servings,
    carbs: total.carbs / servings,
    fat: total.fat / servings,
  }
  return { total, perServing, missing }
}
