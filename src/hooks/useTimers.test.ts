import { act, renderHook } from '@testing-library/react'
import { useTimers } from './useTimers'

describe('useTimers', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  })
  afterEach(() => vi.useRealTimers())

  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))

  it('counts down to zero and reports done', () => {
    const onDone = vi.fn()
    const { result } = renderHook(() => useTimers([300], onDone))
    expect(result.current.get(0)).toEqual({ remaining: 300, running: false, done: false })

    act(() => result.current.start(0))
    advance(120_000)
    expect(result.current.get(0).remaining).toBe(180)

    advance(180_000)
    expect(result.current.get(0)).toEqual({ remaining: 0, running: false, done: true })
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(onDone).toHaveBeenCalledWith(0)
  })

  it('pauses and resumes', () => {
    const { result } = renderHook(() => useTimers([300], vi.fn()))
    act(() => result.current.start(0))
    advance(100_000)
    act(() => result.current.pause(0))
    advance(50_000)
    expect(result.current.get(0)).toEqual({ remaining: 200, running: false, done: false })
    act(() => result.current.start(0))
    advance(10_000)
    expect(result.current.get(0).remaining).toBe(190)
  })

  it('keeps timers independent and resets one', () => {
    const { result } = renderHook(() => useTimers([300, 60], vi.fn()))
    act(() => result.current.start(0))
    advance(10_000)
    expect(result.current.get(1)).toEqual({ remaining: 60, running: false, done: false })
    act(() => result.current.reset(0))
    expect(result.current.get(0)).toEqual({ remaining: 300, running: false, done: false })
  })

  it('lists running timers', () => {
    const { result } = renderHook(() => useTimers([300, undefined, 60], vi.fn()))
    act(() => {
      result.current.start(0)
      result.current.start(2)
    })
    expect(result.current.runningIndexes).toEqual([0, 2])
  })
})
