import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Settings } from './Settings'

describe('Settings', () => {
  it('credits the Ciqual table as its licence requires', () => {
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Réglages' })).toBeInTheDocument()
    expect(screen.getByText(/Table Ciqual 2025, ANSES/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'doi:10.5281/zenodo.17550133' })).toHaveAttribute('href', 'https://doi.org/10.5281/zenodo.17550133')
    expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/deed.fr')
  })

  it('explains that sync is off when the app has no Microsoft id', () => {
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>,
    )
    expect(screen.getByText(/La synchronisation OneDrive n’est pas configurée/)).toBeInTheDocument()
  })
})
