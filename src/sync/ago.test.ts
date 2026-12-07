import { syncedAgo } from './ago'

const NOW = Date.parse('2026-12-07T12:00:00Z')
const before = (ms: number) => new Date(NOW - ms).toISOString()

describe('syncedAgo', () => {
  it('says "à l’instant" under a minute', () => {
    expect(syncedAgo(before(20_000), NOW)).toBe('à l’instant')
  })

  it('counts minutes under an hour', () => {
    expect(syncedAgo(before(2 * 60_000), NOW)).toBe('il y a 2 min')
    expect(syncedAgo(before(59 * 60_000), NOW)).toBe('il y a 59 min')
  })

  it('counts hours under a day', () => {
    expect(syncedAgo(before(3 * 3_600_000 + 10 * 60_000), NOW)).toBe('il y a 3 h')
  })

  it('gives the date beyond a day', () => {
    expect(syncedAgo(before(3 * 86_400_000), NOW)).toMatch(/^le 4 déc\. 2026/)
  })

  it('treats a clock slightly ahead as now', () => {
    expect(syncedAgo(new Date(NOW + 5_000).toISOString(), NOW)).toBe('à l’instant')
  })
})
