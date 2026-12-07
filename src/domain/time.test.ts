import { formatClock, formatDuration, totalMinutes } from './time'

describe('formatClock', () => {
  it('formats a countdown', () => {
    expect(formatClock(300)).toBe('05:00')
    expect(formatClock(59.2)).toBe('01:00')
    expect(formatClock(3900)).toBe('1:05:00')
    expect(formatClock(-3)).toBe('00:00')
  })
})
import { CURRY } from './__fixtures__/curry'

describe('formatDuration', () => {
  it('formats minutes and hours', () => {
    expect(formatDuration(35)).toBe('35 min')
    expect(formatDuration(60)).toBe('1 h')
    expect(formatDuration(110)).toBe('1 h 50')
    expect(formatDuration(0)).toBe('0 min')
  })
})

describe('totalMinutes', () => {
  it('adds preparation, cooking and rest', () => {
    expect(totalMinutes({ ...CURRY, restMin: 10 })).toBe(45)
  })
})
