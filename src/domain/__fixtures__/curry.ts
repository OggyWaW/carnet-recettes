import type { IngredientLine, Recipe } from '../types'

const line = (id: string, label: string, quantity: number, unit: IngredientLine['unit'], ciqualCode?: string): IngredientLine => ({
  id, label, quantity, unit, ciqualCode,
})

export const CURRY: Recipe = {
  id: 'curry',
  name: 'Curry de pois chiches au lait de coco',
  status: 'approuvee',
  remarks: 'Ajouter le jus d’un demi citron vert juste avant de servir.',
  servings: 4,
  prepMin: 15,
  cookMin: 20,
  restMin: 0,
  tags: ['Végé', 'Plat'],
  equipment: ['Cocotte', 'Casserole', 'Planche et couteau'],
  ingredients: [
    line('i1', 'Pois chiches cuits', 480, 'g', 'f-pois'),
    line('i2', 'Lait de coco', 400, 'ml', 'f-coco'),
    line('i3', 'Tomates concassées', 400, 'g', 'f-tomate'),
    line('i4', 'Riz basmati cru', 240, 'g', 'f-riz'),
    line('i5', 'Épinards frais', 100, 'g', 'f-epinard'),
    line('i6', 'Oignon', 1, 'piece', 'f-oignon'),
    line('i7', 'Ail', 2, 'piece', 'f-ail'),
    line('i8', 'Pâte de curry', 2, 'cas', 'f-curry'),
  ],
  steps: [
    { id: 's1', text: 'Émincer l’oignon et l’ail, les faire revenir dans la cocotte.', timerSec: 300 },
    { id: 's2', text: 'Ajouter la pâte de curry et mélanger.', timerSec: 60 },
    { id: 's3', text: 'Verser tomates, lait de coco et pois chiches. Laisser mijoter.', timerSec: 900 },
    { id: 's4', text: 'Cuire le riz dans l’eau bouillante salée.', timerSec: 660 },
    { id: 's5', text: 'Ajouter les épinards hors du feu et servir avec le riz.' },
  ],
  createdAt: '2026-12-07T09:00:00.000Z',
  updatedAt: '2026-12-07T09:00:00.000Z',
}
