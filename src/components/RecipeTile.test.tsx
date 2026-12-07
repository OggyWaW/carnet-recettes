import { render } from '@testing-library/react'
import { tileColor, tileInitial } from '../domain/tile'
import { RecipeTile } from './RecipeTile'

describe('RecipeTile', () => {
  it('gives the same colour to the same id', () => {
    expect(tileColor('abc')).toBe(tileColor('abc'))
  })

  it('uses both colours across ids', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `id-${i}`)
    expect(new Set(ids.map(tileColor))).toEqual(new Set(['#1D4733', '#8A1F35']))
  })

  it('takes the upper-cased first letter, ? when empty', () => {
    expect(tileInitial('  œufs mimosa')).toBe('Œ')
    expect(tileInitial('curry')).toBe('C')
    expect(tileInitial('   ')).toBe('?')
  })

  it('is hidden from screen readers', () => {
    const { container } = render(<RecipeTile id="x" name="Curry" />)
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
    expect(container).toHaveTextContent('C')
  })
})
