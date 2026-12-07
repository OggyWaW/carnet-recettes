import { shuffleStable, tileSize } from './mosaic'

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}` }))
const ids = (list: { id: string }[]) => list.map((r) => r.id)

describe('shuffleStable', () => {
  it('gives the same order for the same seed', () => {
    expect(ids(shuffleStable(items(20), 'a'))).toEqual(ids(shuffleStable(items(20), 'a')))
  })

  it('returns a permutation of the items', () => {
    expect(ids(shuffleStable(items(20), 'a')).sort()).toEqual(ids(items(20)).sort())
  })

  it('keeps the relative order of existing items when one is added', () => {
    const before = ids(shuffleStable(items(20), 'a'))
    const after = ids(shuffleStable([...items(20), { id: 'nouvelle' }], 'a')).filter((id) => id !== 'nouvelle')
    expect(after).toEqual(before)
  })

  it('gives different orders for different seeds', () => {
    expect(ids(shuffleStable(items(20), 'a'))).not.toEqual(ids(shuffleStable(items(20), 'b')))
  })

  it('does not mutate its input', () => {
    const list = items(5)
    shuffleStable(list, 'a')
    expect(ids(list)).toEqual(['r0', 'r1', 'r2', 'r3', 'r4'])
  })
})

describe('tileSize', () => {
  it('follows the 12-card pattern', () => {
    expect(Array.from({ length: 12 }, (_, i) => tileSize(i, 100))).toEqual([
      'big', 'small', 'small', 'tall', 'small', 'small', 'wide', 'small', 'tall', 'small', 'small', 'small',
    ])
  })

  it('repeats the pattern', () => {
    expect(tileSize(12, 100)).toBe('big')
    expect(tileSize(15, 100)).toBe('tall')
  })

  it('turns a tall card into a small one when fewer than two cards follow', () => {
    expect(tileSize(3, 4)).toBe('small')
    expect(tileSize(3, 5)).toBe('small')
    expect(tileSize(3, 6)).toBe('tall')
  })
})
