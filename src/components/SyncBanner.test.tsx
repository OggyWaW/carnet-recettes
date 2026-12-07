import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { SyncStatus } from '../sync/controller'
import { SyncBannerView } from './SyncBanner'

const show = (status: SyncStatus) =>
  render(
    <MemoryRouter>
      <SyncBannerView status={status} />
    </MemoryRouter>,
  )

describe('SyncBanner', () => {
  it('says the sync is pending when offline', () => {
    show({ phase: 'pending', account: 'moi@outlook.fr' })
    expect(screen.getByRole('status')).toHaveTextContent('Synchronisation en attente')
  })

  it('asks to reconnect when the session expired', () => {
    show({ phase: 'auth-required', account: 'moi@outlook.fr' })
    expect(screen.getByRole('status')).toHaveTextContent('Synchronisation en attente')
    expect(screen.getByRole('link', { name: 'Reconnecter OneDrive' })).toHaveAttribute('href', '/reglages')
  })

  it('stays hidden when all is well, signed out or not configured', () => {
    for (const phase of ['ok', 'syncing', 'signed-out', 'disabled'] as const) {
      const { container, unmount } = show({ phase })
      expect(container).toBeEmptyDOMElement()
      unmount()
    }
  })
})
