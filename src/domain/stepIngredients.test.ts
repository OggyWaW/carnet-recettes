import { stepIngredients } from './stepIngredients'
import type { IngredientLine, Step } from './types'

const line = (id: string, label: string): IngredientLine => ({ id, label, quantity: 1, unit: 'g' })
const step = (id: string, text: string): Step => ({ id, text })
const ids = (rows: { line: IngredientLine; sharedWithOtherSteps: boolean }[][]) => rows.map((r) => r.map((x) => x.line.id))

describe('stepIngredients', () => {
  it('finds the ingredients a step names, singular or plural, in the recipe order', () => {
    const lines = [line('pates', 'Pâtes (au choix)'), line('lardons', 'Lardons'), line('huile', 'Huile d’olive'), line('pdt', 'Pommes de terre')]
    const steps = [
      step('a', 'Ajouter {200 g} de lardons et cuire 5 min.'),
      step('b', 'Chauffer {1 c. à soupe} d’huile d’olive puis cuire {250 g} de pâtes.'),
      step('c', 'Éplucher {1} pomme de terre.'),
      step('d', 'Égoutter et servir.'),
    ]
    expect(ids(stepIngredients(steps, lines))).toEqual([['lardons'], ['pates', 'huile'], ['pdt'], []])
  })

  it('accepts a shorter name in the step, like « beurre » for « Beurre pour la béchamel »', () => {
    const lines = [line('b', 'Beurre pour la béchamel'), line('c', 'Crème liquide entière'), line('o', 'Œufs')]
    const steps = [step('a', 'Faire fondre {50 g} de beurre.'), step('x', 'Verser {400 ml} de crème liquide.'), step('y', 'Casser les {4} œufs.')]
    expect(ids(stepIngredients(steps, lines))).toEqual([['b'], ['c'], ['o']])
  })

  it('understands « saler, poivrer » and a name cited by its end, like « la muscade »', () => {
    const lines = [line('sel', 'Sel'), line('poivre', 'Poivre'), line('noix', 'Cerneaux de noix'), line('m', 'Noix de muscade'), line('ail', 'Gousse d’ail')]
    const steps = [step('a', 'Saler et poivrer.'), step('b', 'Parsemer de noix.'), step('c', 'Ajouter la muscade et l’ail.')]
    expect(ids(stepIngredients(steps, lines))).toEqual([['sel', 'poivre'], ['noix'], ['m', 'ail']])
  })

  it('does not see an ingredient inside another word or a compound', () => {
    const lines = [line('eau', 'Eau'), line('sucre', 'Sucre'), line('ail', 'Gousse d’ail')]
    const steps = [step('a', 'Laver les poireaux.'), step('b', 'Ajouter les œufs au mélange sucre-farine.'), step('c', 'Tailler les bâtonnets de taille égale.')]
    expect(ids(stepIngredients(steps, lines))).toEqual([[], [], []])
  })

  it('tells when an ingredient is used by several steps', () => {
    const lines = [line('huile', 'Huile'), line('sel', 'Sel')]
    const steps = [step('a', 'Chauffer {1 c. à soupe} d’huile.'), step('b', 'Badigeonner avec {1 c. à soupe} d’huile, puis saler avec le sel.')]
    expect(stepIngredients(steps, lines)[1].map((x) => [x.line.id, x.sharedWithOtherSteps])).toEqual([
      ['huile', true],
      ['sel', false],
    ])
  })
})
