import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { replaceTracking } from '../sync/controller'
import { Settings } from './Settings'

vi.mock('../sync/controller', () => ({
  useSyncStatus: () => ({ phase: 'tracking-unreadable', account: 'moi@exemple.fr' }),
  connect: vi.fn(),
  disconnect: vi.fn(),
  requestSync: vi.fn(),
  replaceTracking: vi.fn().mockResolvedValue(undefined),
}))

describe('Settings with an unreadable suivi.json', () => {
  afterEach(() => vi.restoreAllMocks())

  it('explains it and replaces the file only after confirmation', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>,
    )
    expect(screen.getByText('Le fichier de suivi sur OneDrive est illisible. Tes données de suivi restent sur cet appareil.')).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Remplacer par les données de cet appareil' })

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    await user.click(button)
    expect(replaceTracking).not.toHaveBeenCalled()

    confirm.mockReturnValueOnce(true)
    await user.click(button)
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(replaceTracking).toHaveBeenCalledTimes(1)
  })
})
