import { formatDuration, totalMinutes } from './time'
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
