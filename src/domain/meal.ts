import { computeNutrition } from './nutrition'
import type { FoodAmount, PortionValues } from './tracking'
import type { Food, IngredientLine, Recipe } from './types'

/**
 * Repas fait autrement ce jour-là : sa propre liste d'ingrédients, pour `baseServings` parts.
 * La recette, elle, ne change pas.
 */
export interface MealChange {
  ingredients: IngredientLine[]
  baseServings: number
}

/** Modification portée par un créneau ou une ligne de journal ; seulement si elle est complète. */
export function mealChangeOf(x: { ingredients?: IngredientLine[]; baseServings?: number } | undefined): MealChange | undefined {
  return x?.ingredients && x.baseServings !== undefined ? { ingredients: x.ingredients, baseServings: x.baseServings } : undefined
}

/** La recette telle que mangée : celle du carnet, ou ses ingrédients remplacés par la modification. */
export function mealRecipe(recipe: Recipe, change?: MealChange): Recipe {
  return change ? { ...recipe, ingredients: change.ingredients, servings: change.baseServings } : recipe
}

/** Valeurs d'une part d'une recette, ou undefined si on ne peut pas les calculer. */
export function portionValues(
  recipe: Recipe | undefined,
  foods: Map<string, Food> | undefined,
): { values: PortionValues; incomplete: boolean } | undefined {
  if (!recipe || recipe.deletedAt || !foods) return undefined
  const { perServing, missing } = computeNutrition(recipe, foods)
  return { values: { ...perServing }, incomplete: missing.length > 0 }
}

/** Valeurs d'une quantité d'un aliment de la table ; undefined si l'aliment ou son poids est inconnu. */
export function foodValues(amount: FoodAmount, name: string, foods: Map<string, Food>): { values: PortionValues; incomplete: boolean } | undefined {
  if (!foods.has(amount.code)) return undefined
  const line: IngredientLine = { id: 'aliment', label: name, quantity: amount.quantity, unit: amount.unit, ciqualCode: amount.code }
  if (amount.gramsPerUnit !== undefined) line.gramsPerUnit = amount.gramsPerUnit
  const { perServing, missing } = computeNutrition(
    { id: 'aliment', name, status: 'approuvee', remarks: '', servings: 1, prepMin: 0, cookMin: 0, restMin: 0, tags: [], equipment: [], ingredients: [line], steps: [], createdAt: '', updatedAt: '' },
    foods,
  )
  return missing.length > 0 ? undefined : { values: { ...perServing }, incomplete: false }
}
