import { targetSize } from './photo'

describe('targetSize', () => {
  it('fits the longest side into the limit, keeping the ratio', () => {
    expect(targetSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(targetSize(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  })

  it('keeps small images unchanged', () => {
    expect(targetSize(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })
})
