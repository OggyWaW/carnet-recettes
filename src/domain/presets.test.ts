import { EQUIPMENT_PRESETS, TAG_PRESETS, mergeSuggestions } from './presets'

describe('mergeSuggestions', () => {
  it('keeps presets first, then used values in French order', () => {
    expect(mergeSuggestions(['Plat', 'Dessert'], ['Soupe', 'Apéritif dînatoire', 'Soupe'])).toEqual([
      'Plat',
      'Dessert',
      'Apéritif dînatoire',
      'Soupe',
    ])
  })

  it('ignores used values that match a preset whatever the case', () => {
    expect(mergeSuggestions(['Végé'], ['végé', ' VÉGÉ '])).toEqual(['Végé'])
  })

  it('drops blank used values', () => {
    expect(mergeSuggestions(['Four'], ['', '  '])).toEqual(['Four'])
  })
})

describe('presets', () => {
  it('has no duplicates', () => {
    for (const list of [TAG_PRESETS, EQUIPMENT_PRESETS]) {
      expect(new Set(list.map((s) => s.toLocaleLowerCase('fr'))).size).toBe(list.length)
    }
  })
})
