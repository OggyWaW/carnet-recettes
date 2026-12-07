import { CURRY } from './__fixtures__/curry'
import type { Recipe } from './types'
import { applianceOf, categoryOf, groupByCategory, styleOf } from './catalogue'

const r = (id: string, name: string, tags: string[], equipment: string[] = []): Recipe => ({ ...CURRY, id, name, tags, equipment })

describe('catalogue', () => {
  it('reads the category from the tags, in menu order', () => {
    expect(categoryOf(r('a', 'A', ['Healthy', 'Plat']))).toBe('Plat')
    expect(categoryOf(r('a', 'A', ['Apéro', 'Entrée']))).toBe('Entrée')
    expect(categoryOf(r('a', 'A', ['Végé']))).toBeNull()
  })

  it('groups by category in menu order, names sorted, others last', () => {
    const groups = groupByCategory([
      r('1', 'Tiramisu', ['Dessert']),
      r('2', 'Velouté', ['Entrée']),
      r('3', 'Autre chose', []),
      r('4', 'Crêpes', ['Dessert']),
    ])
    expect(groups.map((g) => [g.label, g.recipes.map((x) => x.name)])).toEqual([
      ['Entrées', ['Velouté']],
      ['Desserts', ['Crêpes', 'Tiramisu']],
      ['Autres', ['Autre chose']],
    ])
  })

  it('finds the style and the main appliance', () => {
    expect(styleOf(r('a', 'A', ['Plat', 'Cheat meal']))).toBe('Cheat meal')
    expect(styleOf(r('a', 'A', ['Plat']))).toBeNull()
    expect(applianceOf(r('a', 'A', [], ['Mixeur plongeant', 'Cookeo']))).toBe('Cookeo')
    expect(applianceOf(r('a', 'A', [], ['Saladier']))).toBeNull()
  })
})
