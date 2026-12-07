import { CURRY } from './__fixtures__/curry'
import { FOOD_MAP, FOODS } from './__fixtures__/foods'
import {
  claudeMessage,
  foodKey,
  fridgeOptions,
  frequentFoods,
  lineKey,
  matchRecipes,
  searchFridge,
  shortName,
} from './fridge'
import type { IngredientLine, Recipe } from './types'

const line = (id: string, label: string, ciqualCode?: string): IngredientLine => ({ id, label, quantity: 1, unit: 'piece', ciqualCode })

const recipe = (id: string, name: string, labels: string[], extra: Partial<Recipe> = {}): Recipe => ({
  ...CURRY,
  id,
  name,
  ingredients: labels.map((l, i) => line(`${id}-${i}`, l)),
  ...extra,
})

describe('shortName and foodKey', () => {
  it('keeps the part before the first comma', () => {
    expect(shortName(' Courgette, crue ')).toBe('Courgette')
  })

  it('brings plurals, accents and Ciqual variants together', () => {
    expect(foodKey('Courgettes')).toBe('courgette')
    expect(foodKey('Courgette, crue')).toBe('courgette')
    expect(foodKey('Courgette, cuite')).toBe('courgette')
    expect(foodKey('Œufs')).toBe('oeuf')
    expect(foodKey('Riz')).toBe('riz')
    expect(foodKey('Noix')).toBe('noix')
    expect(foodKey('Pois  chiches cuits')).toBe('pois chiche cuit')
  })
})

describe('lineKey', () => {
  it('uses the Ciqual name when the food is known, the label otherwise', () => {
    const tomates = CURRY.ingredients.find((i) => i.ciqualCode === 'f-tomate')!
    expect(lineKey(tomates, FOOD_MAP)).toBe('tomate')
    expect(lineKey(tomates)).toBe('tomate concassee')
  })
})

describe('matchRecipes', () => {
  it('lists the chosen foods a recipe uses, in the order chosen', () => {
    const [m] = matchRecipes([CURRY], ['Tomate', 'Ail', 'Feta'], FOOD_MAP)
    expect(m.recipe.id).toBe('curry')
    expect(m.used).toEqual(['Tomate', 'Ail'])
  })

  it('ranks by foods used, then by total time, then by name', () => {
    const slowBoth = recipe('slow', 'Lent', ['Tomates', 'Ail'], { prepMin: 60, cookMin: 0, restMin: 0 })
    const fastOne = recipe('fast', 'Rapide', ['Tomate'], { prepMin: 5, cookMin: 0, restMin: 0 })
    const slowOne = recipe('slow1', 'Aaa lent', ['Tomate'], { prepMin: 30, cookMin: 0, restMin: 0 })
    const sameTime = recipe('same', 'Zzz', ['Tomate'], { prepMin: 5, cookMin: 0, restMin: 0 })
    const ids = matchRecipes([slowOne, sameTime, fastOne, slowBoth], ['Tomate', 'Ail']).map((m) => m.recipe.id)
    expect(ids).toEqual(['slow', 'fast', 'same', 'slow1'])
  })

  it('leaves out deleted recipes and recipes using none of the foods', () => {
    const deleted = recipe('del', 'Supprimée', ['Tomate'], { deletedAt: '2026-12-07T10:00:00.000Z' })
    const other = recipe('other', 'Autre', ['Pomme'])
    expect(matchRecipes([deleted, other], ['Tomate'])).toEqual([])
  })

  it('counts a food used twice in a recipe once', () => {
    const cake = recipe('cake', 'Gâteau', ['Beurre', 'Beurres'])
    expect(matchRecipes([cake], ['Beurre'])[0].used).toEqual(['Beurre'])
  })
})

describe('fridgeOptions and searchFridge', () => {
  const freeLine = recipe('cookies', 'Cookies', ['M&M’s'])
  const options = fridgeOptions(FOODS, [CURRY, freeLine])

  it('puts foods of my recipes first', () => {
    const [first] = searchFridge(options, 'tom', [])
    expect(first).toEqual({ label: 'Tomate', inRecipes: true })
  })

  it('does not offer a food already chosen', () => {
    expect(searchFridge(options, 'tom', ['Tomates']).map((o) => o.label)).not.toContain('Tomate')
  })

  it('finds free labels of my recipes', () => {
    expect(searchFridge(options, 'm&m', []).map((o) => o.label)).toEqual(['M&M’s'])
  })

  it('returns nothing for an empty query', () => {
    expect(searchFridge(options, '  ', [])).toEqual([])
  })

  it('marks Ciqual foods absent from my recipes', () => {
    expect(fridgeOptions([...FOODS], []).every((o) => !o.inRecipes)).toBe(true)
  })
})

describe('frequentFoods', () => {
  it('lists the foods found in the most recipes first', () => {
    const other = recipe('o', 'Soupe', ['Ail', 'Oignons'])
    expect(frequentFoods([CURRY, other], FOOD_MAP).slice(0, 2)).toEqual(['Ail', 'Oignon'])
  })
})

describe('claudeMessage', () => {
  it('lists the foods the French way', () => {
    expect(claudeMessage(['Courgette'])).toBe('Trouve-moi 3 recettes avec courgette, à ajouter au Catalogue.')
    expect(claudeMessage(['Courgette', 'Tomate'])).toBe('Trouve-moi 3 recettes avec courgette et tomate, à ajouter au Catalogue.')
    expect(claudeMessage(['Courgette', 'Tomate', 'Feta'])).toBe(
      'Trouve-moi 3 recettes avec courgette, tomate et feta, à ajouter au Catalogue.',
    )
  })
})
