import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { useBack } from './useBack'

function BackButton() {
  const back = useBack('/catalogue')
  return (
    <button type="button" onClick={back}>
      Retour
    </button>
  )
}

// MemoryRouter donne la clé « default » à la première entrée seulement, comme un premier chargement.
function renderAt(entries: string[]) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/liste" element={<p>Liste</p>} />
        <Route path="/catalogue" element={<p>Catalogue</p>} />
        <Route path="/fiche" element={<BackButton />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('useBack', () => {
  it('goes back when there is history', async () => {
    const user = userEvent.setup()
    renderAt(['/liste', '/fiche'])
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByText('Liste')).toBeInTheDocument()
  })

  it('falls back when opened directly', async () => {
    const user = userEvent.setup()
    renderAt(['/fiche'])
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByText('Catalogue')).toBeInTheDocument()
  })
})
