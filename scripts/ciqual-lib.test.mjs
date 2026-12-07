import { buildRows, parseValue } from './ciqual-lib.mjs'

describe('parseValue', () => {
  it('reads French decimals', () => {
    expect(parseValue('12,3')).toBe(12.3)
    expect(parseValue(' 140 ')).toBe(140)
  })

  it('maps traces, upper bounds and missing values to 0', () => {
    expect(parseValue('< 0,5')).toBe(0)
    expect(parseValue('traces')).toBe(0)
    expect(parseValue('-')).toBe(0)
    expect(parseValue('')).toBe(0)
    expect(parseValue(undefined)).toBe(0)
  })
})

describe('buildRows', () => {
  it('builds compact rows sorted by name with rounded values', () => {
    const rows = buildRows([
      { code: '20034', name: 'Oignon, cru', group: 'légumes', kcal: '40,4', protein: '1,1', carbs: '7,49', fat: '< 0,5' },
      { code: '22000', name: 'Ail, cru', group: 'légumes', kcal: '131', protein: '6,04', carbs: '24,3', fat: '0,51' },
    ])
    expect(rows).toEqual([
      ['22000', 'Ail, cru', 'légumes', 131, 6, 24.3, 0.5],
      ['20034', 'Oignon, cru', 'légumes', 40, 1.1, 7.5, 0],
    ])
  })

  it('drops foods without energy value', () => {
    const rows = buildRows([{ code: '1', name: 'Eau', group: 'boissons', kcal: '-', protein: '-', carbs: '-', fat: '-' }])
    expect(rows).toEqual([])
  })
})
