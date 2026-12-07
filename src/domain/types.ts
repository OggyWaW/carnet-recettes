export type Unit = 'g' | 'ml' | 'piece' | 'cas' | 'cac'

export interface IngredientLine {
  id: string
  label: string
  quantity: number
  unit: Unit
  /** Code de l'aliment dans la table Ciqual. */
  ciqualCode?: string
  /** Poids d'une unité en grammes (pièce, cuillère) ou densité en g/ml, saisi par l'utilisateur. */
  gramsPerUnit?: number
}

export interface Step {
  id: string
  text: string
  timerSec?: number
}

export type Status = 'a-tester' | 'approuvee'

export interface Recipe {
  id: string
  name: string
  status: Status
  remarks: string
  servings: number
  prepMin: number
  cookMin: number
  restMin: number
  tags: string[]
  equipment: string[]
  ingredients: IngredientLine[]
  steps: Step[]
  photoId?: string
  /** Lien de la recette d'origine. */
  sourceUrl?: string
  createdAt: string
  updatedAt: string
  deletedAt?: string
}

/** Aliment Ciqual, valeurs pour 100 g. */
export interface Food {
  code: string
  name: string
  group: string
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export interface NutritionResult {
  total: Macros
  perServing: Macros
  /** Libellés des ingrédients exclus du calcul (aliment non lié ou poids inconnu). */
  missing: string[]
}
