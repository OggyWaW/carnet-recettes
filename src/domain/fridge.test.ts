import { CURRY } from './__fixtures__/curry'
import { FOOD_MAP, FOODS } from './__fixtures__/foods'
import {
  claudeMessage,
  foodKey,
  fridgeOptions,
  frequentFoods,
  lineTerms,
  matchRecipes,
  sameFood,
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
  it('keeps the part before the first comma, without brackets', () => {
    expect(shortName(' Courgette, crue ')).toBe('Courgette')
    expect(shortName('Beurre doux (base)')).toBe('Beurre doux')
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

describe('sameFood', () => {
  it('finds a food as whole words inside a longer name', () => {
    expect(sameFood('poulet', 'filet de poulet')).toBe(true)
    expect(sameFood('oeuf', 'oeuf cru')).toBe(true)
    expect(sameFood('pois chiche', 'pois chiche cuit')).toBe(true)
    expect(sameFood('ail', 'caille')).toBe(false)
  })

  it('does not take a compound name for its first word', () => {
    expect(sameFood('pomme', 'pomme de terre')).toBe(false)
    expect(sameFood('pomme de terre', 'pomme de terre')).toBe(true)
    expect(sameFood('lait', 'lait de coco')).toBe(false)
    expect(sameFood('coco', 'lait de coco')).toBe(true)
  })

  it('does not take a compound name for one of its other words', () => {
    expect(sameFood('beurre', 'haricot beurre')).toBe(false)
    expect(sameFood('haricot', 'haricot beurre')).toBe(false)
    expect(sameFood('haricot beurre', 'haricot beurre')).toBe(true)
    expect(sameFood('lait', 'chocolat au lait')).toBe(false)
    expect(sameFood('chocolat', 'chocolat au lait')).toBe(true)
    expect(sameFood('lait', 'fromage bleu au lait de vache')).toBe(false)
    expect(sameFood('noisette', 'pomme de terre noisette')).toBe(false)
    expect(sameFood('pomme de terre', 'pomme de terre noisette')).toBe(true)
    expect(sameFood('pomme', 'chou romanesco ou brocoli a pomme')).toBe(false)
  })

  it('does not take a pastry for pasta', () => {
    expect(foodKey('Pâtes')).toBe('pate')
    for (const term of ['pate brisee', 'pate feuilletee', 'pate a pizza', 'pate sablee', 'pate d amande', 'beurre de cacahuete ou pate d arachide']) {
      expect(sameFood('pate', term)).toBe(false)
    }
    expect(sameFood('pate', 'pate alimentaire cuite')).toBe(true)
  })
})

describe('lineTerms', () => {
  it('uses the label and, when known, the Ciqual name', () => {
    const tomates = CURRY.ingredients.find((i) => i.ciqualCode === 'f-tomate')!
    expect(lineTerms(tomates, FOOD_MAP)).toEqual(['tomate concassee', 'tomate'])
    expect(lineTerms(tomates)).toEqual(['tomate concassee'])
  })
})

describe('matchRecipes', () => {
  it('lists the chosen foods a recipe uses, in the order chosen', () => {
    const [m] = matchRecipes([CURRY], ['Tomate', 'Ail', 'Feta'], FOOD_MAP)
    expect(m.recipe.id).toBe('curry')
    expect(m.used).toEqual(['Tomate', 'Ail'])
  })

  it('finds what I wrote differently', () => {
    const r = recipe('r', 'Quiche', ['Œufs', 'Filets de poulet', 'Pommes de terre'])
    expect(matchRecipes([r], ['Oeuf', 'Poulet', 'Pomme'])[0].used).toEqual(['Oeuf', 'Poulet'])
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
    const cake = recipe('cake', 'Gâteau', ['Beurre doux (base)', 'Beurre doux (décor)'])
    expect(matchRecipes([cake], ['Beurre'])[0].used).toEqual(['Beurre'])
  })
})

describe('fridgeOptions and searchFridge', () => {
  const freeLine = recipe('cookies', 'Cookies', ['M&M’s'])
  const options = fridgeOptions(FOODS, [CURRY, freeLine])

  it('offers foods of my recipes first, my own labels included', () => {
    const found = searchFridge(options, 'tom', [])
    expect(found.slice(0, 2)).toEqual([
      { label: 'Tomate', inRecipes: true },
      { label: 'Tomates concassées', inRecipes: true },
    ])
  })

  it('marks Ciqual foods my recipes contain', () => {
    expect(searchFridge(options, 'tom', [])).toContainEqual({ label: 'Tomate', inRecipes: true })
    expect(fridgeOptions(FOODS, []).every((o) => !o.inRecipes)).toBe(true)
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
})

describe('frequentFoods', () => {
  it('lists the foods found in the most recipes first, as I wrote them', () => {
    const other = recipe('o', 'Soupe', ['Ail', 'Oignon'])
    expect(frequentFoods([CURRY, other]).slice(0, 2)).toEqual(['Ail', 'Oignon'])
  })

  it('folds variants into the simpler food when there is one', () => {
    const a = recipe('a', 'A', ['Beurre doux (base)', 'Filets de poulet'])
    const b = recipe('b', 'B', ['Beurre', 'Beurre salé'])
    const c = recipe('c', 'C', ['Pommes de terre', 'Pommes'])
    expect(frequentFoods([a, b, c])).toEqual(['Beurre', 'Filets de poulet', 'Pommes', 'Pommes de terre'])
  })

  it('leaves out cupboard staples', () => {
    const r = recipe('r', 'Pâte', ['Eau du robinet', 'Sel', 'Poivre noir', 'Huile d’olive', 'Farine', 'Sucre', 'Courgette'])
    expect(frequentFoods([r])).toEqual(['Courgette'])
  })

  it('leaves out staples anywhere in the name, and spices', () => {
    const r = recipe('r', 'Épicé', ['Fleur de sel', 'Gros sel', 'Bicarbonate', 'Maïzena', 'Cumin', 'Paprika', 'Cannelle', 'Herbes de Provence', 'Courgette'])
    expect(frequentFoods([r])).toEqual(['Courgette'])
  })

  it('keeps a compound as its own quick pick', () => {
    const a = recipe('a', 'A', ['Beurre'])
    const b = recipe('b', 'B', ['Haricots beurre'])
    const c = recipe('c', 'C', ['Haricots beurre'])
    expect(frequentFoods([a, b, c])).toEqual(['Haricots beurre', 'Beurre'])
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
