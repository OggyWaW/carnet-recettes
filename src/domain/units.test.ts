import { FOOD_MAP } from './__fixtures__/foods'
import { defaultGramsPerUnit, formatQuantity, scaleQuantity, toGrams } from './units'
import { normalize } from './text'
import type { IngredientLine } from './types'

const line = (over: Partial<IngredientLine>): IngredientLine => ({
  id: 'x', label: 'x', quantity: 1, unit: 'g', ...over,
})

describe('normalize', () => {
  it('lowercases and strips accents and ligatures', () => {
    expect(normalize('Œuf')).toBe('oeuf')
    expect(normalize('  Épinard, CRU ')).toBe('epinard, cru')
  })
})

describe('toGrams', () => {
  it('converts spoons with default weights', () => {
    expect(toGrams(line({ quantity: 2, unit: 'cas' }))).toBe(30)
    expect(toGrams(line({ quantity: 3, unit: 'cac' }))).toBe(15)
  })

  it('uses the user weight for a piece', () => {
    expect(toGrams(line({ quantity: 1, unit: 'piece', gramsPerUnit: 110 }))).toBe(110)
  })

  it('uses the default piece weight of the food', () => {
    expect(toGrams(line({ quantity: 2, unit: 'piece' }), FOOD_MAP.get('f-oignon'))).toBe(220)
  })

  it('returns null for a piece without known weight', () => {
    expect(toGrams(line({ quantity: 1, unit: 'piece' }))).toBeNull()
    expect(toGrams(line({ quantity: 1, unit: 'piece' }), FOOD_MAP.get('f-riz'))).toBeNull()
  })

  it('applies density for ml', () => {
    expect(toGrams(line({ quantity: 100, unit: 'ml' }), FOOD_MAP.get('f-huile'))).toBe(92)
    expect(toGrams(line({ quantity: 100, unit: 'ml' }), FOOD_MAP.get('f-coco'))).toBe(100)
    expect(toGrams(line({ quantity: 100, unit: 'ml', gramsPerUnit: 1.4 }))).toBeCloseTo(140)
  })
})

describe('defaultGramsPerUnit', () => {
  it('proposes the default weight or density for the unit', () => {
    expect(defaultGramsPerUnit('piece', FOOD_MAP.get('f-oignon'))).toBe(110)
    expect(defaultGramsPerUnit('piece', FOOD_MAP.get('f-riz'))).toBeUndefined()
    expect(defaultGramsPerUnit('cas')).toBe(15)
    expect(defaultGramsPerUnit('cac')).toBe(5)
    expect(defaultGramsPerUnit('ml', FOOD_MAP.get('f-huile'))).toBe(0.92)
    expect(defaultGramsPerUnit('ml')).toBe(1)
    expect(defaultGramsPerUnit('g')).toBeUndefined()
  })
})

describe('scaleQuantity', () => {
  it('rounds grams to 5 from 50 g', () => {
    expect(scaleQuantity(480, 'g', 1.25)).toBe(600)
    expect(scaleQuantity(400, 'ml', 1 / 3)).toBe(135)
  })

  it('rounds small grams to the unit, never to zero', () => {
    expect(scaleQuantity(2, 'g', 1)).toBe(2)
    expect(scaleQuantity(3, 'g', 0.25)).toBe(1)
    expect(scaleQuantity(1, 'g', 0.1)).toBe(1)
  })

  it('rounds other units to 0.5, never to zero', () => {
    expect(scaleQuantity(1, 'piece', 1.5)).toBe(1.5)
    expect(scaleQuantity(2, 'cas', 0.25)).toBe(0.5)
    expect(scaleQuantity(1, 'cac', 0.1)).toBe(0.5)
  })

  it('keeps zero at zero', () => {
    expect(scaleQuantity(0, 'g', 2)).toBe(0)
  })
})

describe('formatQuantity', () => {
  it('formats with French decimals and unit labels', () => {
    expect(formatQuantity(480, 'g')).toBe('480 g')
    expect(formatQuantity(1.5, 'cas')).toBe('1,5 c. à soupe')
    expect(formatQuantity(1, 'cac')).toBe('1 c. à café')
    expect(formatQuantity(1, 'piece')).toBe('1 pièce')
    expect(formatQuantity(2, 'piece')).toBe('2 pièces')
  })
})
