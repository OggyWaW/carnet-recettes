import type { Food } from '../types'

// Valeurs de test (pour 100 g), pas des valeurs Ciqual officielles.
const food = (code: string, name: string, group: string, kcal: number, protein: number, carbs: number, fat: number): Food => ({
  code, name, group, kcal, protein, carbs, fat,
})

export const FOODS: Food[] = [
  food('f-pois', 'Pois chiche, appertisé, égoutté', 'légumineuses', 140, 8.9, 21, 2.6),
  food('f-coco', 'Lait de coco', 'matières grasses', 190, 2, 3, 19),
  food('f-tomate', 'Tomate, concassée, appertisée', 'légumes', 25, 1, 4, 0.2),
  food('f-riz', 'Riz basmati, cru', 'céréales', 350, 7.5, 78, 0.9),
  food('f-epinard', 'Épinard, cru', 'légumes', 23, 2.9, 1.4, 0.4),
  food('f-oignon', 'Oignon, cru', 'légumes', 40, 1.1, 7.5, 0.1),
  food('f-ail', 'Ail, cru', 'légumes', 130, 6, 24, 0.5),
  food('f-curry', 'Pâte de curry', 'condiments', 100, 2, 10, 8),
  food('f-huile', "Huile d'olive vierge extra", 'matières grasses', 900, 0, 0, 100),
]

export const FOOD_MAP = new Map(FOODS.map((f) => [f.code, f]))
