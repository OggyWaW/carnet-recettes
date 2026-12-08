import { activeTarget, computedTarget, isValidWeight, weightAverage, weightTrend } from './body'
import type { Profile, WeightEntry } from './tracking'

const w = (date: string, kg: number, deletedAt?: string): WeightEntry => ({ id: date, date, kg, updatedAt: `${date}T08:00:00.000Z`, deletedAt })

const PROFILE: Profile = {
  heightCm: 180,
  birthYear: 1990,
  sex: 'homme',
  activity: 'moderee',
  goal: 'garder',
  kcalTarget: { mode: 'calc' },
  updatedAt: '2026-12-01T00:00:00.000Z',
}

describe('weightAverage', () => {
  it('averages the weigh-ins of the 7 calendar days ending on the date', () => {
    const weights = [w('2026-11-30', 80), w('2026-12-05', 79), w('2026-12-08', 78)]
    expect(weightAverage(weights, '2026-12-08')).toBe(78.5)
  })

  it('ignores deleted weigh-ins and has no average without any', () => {
    expect(weightAverage([w('2026-12-08', 70, '2026-12-08T09:00:00.000Z')], '2026-12-08')).toBeUndefined()
  })
})

describe('weightTrend', () => {
  it('compares the average on the last weigh-in day with 7 days earlier', () => {
    const weights = [w('2026-12-01', 80), w('2026-12-08', 79)]
    expect(weightTrend(weights)).toBe(-1)
  })

  it('has no trend without a weigh-in 7 days before the last one', () => {
    expect(weightTrend([w('2026-12-07', 80), w('2026-12-08', 79)])).toBeUndefined()
  })
})

describe('computedTarget', () => {
  const weights = [w('2026-12-08', 80)]

  it('uses Mifflin-St Jeor times the activity factor, rounded to 50', () => {
    expect(computedTarget(PROFILE, weights, '2026-12-08')).toBe(2700)
  })

  it('takes 400 kcal off to lose a little, before rounding', () => {
    expect(computedTarget({ ...PROFILE, goal: 'perdre-un-peu' }, weights, '2026-12-08')).toBe(2300)
  })

  it('uses −161 for a woman', () => {
    // (800 + 1125 − 180 − 161) × 1.55 = 2455,2 → 2450
    expect(computedTarget({ ...PROFILE, sex: 'femme' }, weights, '2026-12-08')).toBe(2450)
  })

  it('uses the last weigh-in when none is recent, and needs a weight and a full profile', () => {
    expect(computedTarget(PROFILE, [w('2026-10-01', 80)], '2026-12-08')).toBe(2700)
    expect(computedTarget(PROFILE, [], '2026-12-08')).toBeUndefined()
    expect(computedTarget({ ...PROFILE, heightCm: undefined }, weights, '2026-12-08')).toBeUndefined()
    expect(computedTarget(undefined, weights, '2026-12-08')).toBeUndefined()
  })
})

describe('activeTarget', () => {
  const weights = [w('2026-12-08', 80)]

  it('gives the computed, own or no target', () => {
    expect(activeTarget(PROFILE, weights, '2026-12-08')).toEqual({ kcal: 2700, computed: true })
    expect(activeTarget({ ...PROFILE, kcalTarget: { mode: 'perso', value: 1900 } }, weights, '2026-12-08')).toEqual({ kcal: 1900, computed: false })
    expect(activeTarget({ ...PROFILE, kcalTarget: { mode: 'off' } }, weights, '2026-12-08')).toBeUndefined()
  })
})

it('accepts weights from 30 to 300 kg', () => {
  expect(isValidWeight(29.9)).toBe(false)
  expect(isValidWeight(300)).toBe(true)
  expect(isValidWeight(Number.NaN)).toBe(false)
})
