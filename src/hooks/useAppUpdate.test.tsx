import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { useAppUpdate } from './useAppUpdate'

function fakeServiceWorker(controller: object | null) {
  const sw = Object.assign(new EventTarget(), {
    controller,
    getRegistration: vi.fn().mockResolvedValue({ update: vi.fn() }),
  })
  vi.stubGlobal('navigator', { serviceWorker: sw })
  return sw
}

function renderUpdate(path: string, reload: () => void) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  return renderHook(
    () => {
      useAppUpdate(reload)
      return useNavigate()
    },
    { wrapper },
  )
}

describe('useAppUpdate', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reloads when a new version takes over', () => {
    const sw = fakeServiceWorker({})
    const reload = vi.fn()
    renderUpdate('/', reload)
    act(() => void sw.dispatchEvent(new Event('controllerchange')))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does not reload on the first install', () => {
    const sw = fakeServiceWorker(null)
    const reload = vi.fn()
    renderUpdate('/', reload)
    act(() => void sw.dispatchEvent(new Event('controllerchange')))
    expect(reload).not.toHaveBeenCalled()
  })

  it.each(['/recette/a/cuisine', '/recette/a/modifier', '/nouvelle'])('waits until the user leaves %s', (path) => {
    const sw = fakeServiceWorker({})
    const reload = vi.fn()
    const { result } = renderUpdate(path, reload)
    act(() => void sw.dispatchEvent(new Event('controllerchange')))
    expect(reload).not.toHaveBeenCalled()
    act(() => void result.current('/'))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('looks for a new version when the app comes back to the foreground', () => {
    const sw = fakeServiceWorker({})
    renderUpdate('/', vi.fn())
    document.dispatchEvent(new Event('visibilitychange'))
    expect(sw.getRegistration).toHaveBeenCalled()
  })
})
