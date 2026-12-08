import { formatKg, portionLabel } from './trackingFormat'

it('names the parts the French way', () => {
  expect([0, 0.5, 1, 1.5, 2, 6].map(portionLabel)).toEqual(['pas mangé', '½ part', '1 part', '1 ½ part', '2 parts', '6 parts'])
})

it('shows a weight with one decimal and a comma', () => {
  expect(formatKg(78.4)).toBe('78,4')
  expect(formatKg(80)).toBe('80,0')
})
