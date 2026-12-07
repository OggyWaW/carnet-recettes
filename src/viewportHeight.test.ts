import { trackViewportHeight } from './viewportHeight'

describe('trackViewportHeight', () => {
  it('writes the visible height and follows its changes', () => {
    const root = document.documentElement
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 700 })
    trackViewportHeight()
    expect(root.style.getPropertyValue('--app-height')).toBe('700px')
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 640 })
    window.dispatchEvent(new Event('resize'))
    expect(root.style.getPropertyValue('--app-height')).toBe('640px')
  })
})
