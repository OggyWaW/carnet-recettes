import { EMPTY_TRACKING, type JournalEntry, type TrackingState } from './tracking'
import { weekSummary } from './trackingWeek'

const manual = (date: string, kcal: number, portions = 1): JournalEntry => ({
  id: `${date}-${kcal}`,
  date,
  moment: 'midi',
  name: 'Plat',
  portions,
  perPortion: { kcal, protein: 10, carbs: 20, fat: 5 },
  updatedAt: '2026-12-08T10:00:00.000Z',
})
const state = (...entries: JournalEntry[]): TrackingState => ({ ...EMPTY_TRACKING, entries })
const noWeek = { slots: [] }

describe('weekSummary', () => {
  it('averages only the past days where something was eaten', () => {
    const s = state(manual('2026-12-07', 2000), manual('2026-12-05', 1800), manual('2026-12-06', 500, 0), manual('2026-12-08', 900), manual('2026-12-10', 2500))
    const summary = weekSummary(s, noWeek, '2026-12-07', '2026-12-08', new Map(), undefined)
    // Lundi 7 → dimanche 13 : seul le 7 est passé et mangé.
    expect(summary.days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
    expect(summary.days.map((d) => [d.counted, d.planned])).toEqual([
      [true, false],
      [false, false],
      [false, true],
      [false, true],
      [false, true],
      [false, true],
      [false, true],
    ])
    expect(summary.average).toEqual({ kcal: 2000, protein: 10, carbs: 20, fat: 5, approx: false })
  })

  it('averages several days and has no average without any', () => {
    const s = state(manual('2026-11-30', 2000), manual('2026-12-01', 1600))
    expect(weekSummary(s, noWeek, '2026-11-30', '2026-12-08', new Map(), undefined).average?.kcal).toBe(1800)
    expect(weekSummary(EMPTY_TRACKING, noWeek, '2026-11-30', '2026-12-08', new Map(), undefined).average).toBeUndefined()
  })
})
