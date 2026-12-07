import { formatDecimal, parseDecimal } from './number'

describe('parseDecimal', () => {
  it('reads comma or dot decimals', () => {
    expect(parseDecimal('1,5')).toBe(1.5)
    expect(parseDecimal(' 2.25 ')).toBe(2.25)
    expect(parseDecimal('480')).toBe(480)
  })

  it('returns NaN for blank or invalid input', () => {
    expect(parseDecimal('')).toBeNaN()
    expect(parseDecimal('abc')).toBeNaN()
    expect(parseDecimal('-3')).toBeNaN()
  })
})

describe('formatDecimal', () => {
  it('writes French decimals', () => {
    expect(formatDecimal(1.5)).toBe('1,5')
    expect(formatDecimal(480)).toBe('480')
  })
})
