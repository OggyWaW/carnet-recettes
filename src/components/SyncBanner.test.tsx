import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { SyncStatus } from '../sync/controller'
import { SyncBannerView } from './SyncBanner'

const show = (status: SyncStatus, onReconnect = () => {}) =>
  render(
    <MemoryRouter>
      <SyncBannerView status={status} onReconnect={onReconnect} />
    </MemoryRouter>,
  )

describe('SyncBanner', () => {
  it('says the sync is pending when offline', () => {
    show({ phase: 'pending', account: 'moi@outlook.fr' })
    expect(screen.getByRole('status')).toHaveTextContent('Synchronisation en attente')
  })

  it('reconnects in one tap when the session expired', async () => {
    const onReconnect = vi.fn()
    show({ phase: 'auth-required', account: 'moi@outlook.fr' }, onReconnect)
    expect(screen.getByRole('status')).toHaveTextContent('Synchronisation en attente')
    await userEvent.click(screen.getByRole('button', { name: 'Reconnecter OneDrive' }))
    expect(onReconnect).toHaveBeenCalledOnce()
  })

  it('stays hidden when all is well, signed out or not configured', () => {
    for (const phase of ['ok', 'syncing', 'signed-out', 'disabled'] as const) {
      const { container, unmount } = show({ phase })
      expect(container).toBeEmptyDOMElement()
      unmount()
    }
  })
})
