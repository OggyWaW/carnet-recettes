import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { setHistoryIndex } from '../test/history'
import { useBack } from './useBack'

function BackButton() {
  const back = useBack('/catalogue')
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={back}>
        Retour
      </button>
      <button type="button" onClick={() => navigate('/fiche?v=2', { replace: true })}>
        Remplacer
      </button>
    </>
  )
}

function renderAt(entries: string[]) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/liste" element={<p>Liste</p>} />
        <Route path="/catalogue" element={<p>Liste du catalogue</p>} />
        <Route path="/fiche" element={<BackButton />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('useBack', () => {
  afterEach(() => setHistoryIndex(0))

  it('goes back when the app has a previous screen', async () => {
    const user = userEvent.setup()
    setHistoryIndex(1)
    renderAt(['/liste', '/fiche'])
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByText('Liste')).toBeInTheDocument()
  })

  it('falls back when opened directly', async () => {
    const user = userEvent.setup()
    renderAt(['/fiche'])
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByText('Liste du catalogue')).toBeInTheDocument()
  })

  it('still falls back after the first screen was replaced', async () => {
    const user = userEvent.setup()
    renderAt(['/fiche'])
    await user.click(screen.getByRole('button', { name: 'Remplacer' }))
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByText('Liste du catalogue')).toBeInTheDocument()
  })
})
