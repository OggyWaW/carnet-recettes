import { scaleStepText } from './stepText'

describe('scaleStepText', () => {
  it('removes the braces and keeps the quantity when servings do not change', () => {
    expect(scaleStepText('Verser la farine ({125 g}).', 1)).toBe('Verser la farine (125 g).')
  })

  it('scales grams, counts and spoons', () => {
    expect(scaleStepText('Ajouter {90 g} de sucre, les œufs ({2}) et l’huile ({1 c. à soupe}).', 2)).toBe(
      'Ajouter 180 g de sucre, les œufs (4) et l’huile (2 c. à soupe).',
    )
  })

  it('rounds like the ingredient list', () => {
    expect(scaleStepText('{125 g} / {800 ml} / {3} / {10 g}', 0.5)).toBe('65 g / 400 ml / 1,5 / 5 g')
  })

  it('reads and writes decimal commas', () => {
    expect(scaleStepText('{0,5} œuf', 3)).toBe('1,5 œuf')
  })

  it('leaves numbers outside braces untouched', () => {
    expect(scaleStepText('Four à 180 °C, moule de 20 cm, 20 s.', 3)).toBe('Four à 180 °C, moule de 20 cm, 20 s.')
  })

  it('leaves braces without a number untouched', () => {
    expect(scaleStepText('{au choix}', 2)).toBe('{au choix}')
  })
})
