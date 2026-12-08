import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BottomNav } from './BottomNav'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
    </MemoryRouter>,
  )
}

describe('BottomNav', () => {
  it('shows four tabs around the add button', () => {
    renderAt('/')
    const links = screen.getAllByRole('link')
    expect(links.map((l) => l.getAttribute('aria-label') ?? l.textContent)).toEqual([
      'Mes recettes',
      'Catalogue',
      'Ajouter une recette',
      'Semaine',
      'Courses',
    ])
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/', '/catalogue', '/nouvelle?dans=approuvee', '/semaine', '/courses'])
  })

  it('hides on the profile form, shows on Suivi and Journée', () => {
    const { unmount } = renderAt('/suivi/profil')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    unmount()
    renderAt('/suivi')
    expect(screen.getByRole('navigation')).toBeInTheDocument()
  })

  it.each(['/catalogue', '/semaine', '/courses', '/reglages'])('adds to the catalogue from %s', (path) => {
    renderAt(path)
    expect(screen.getByRole('link', { name: 'Ajouter une recette' })).toHaveAttribute('href', '/nouvelle?dans=a-tester')
  })

  it.each(['/recette/curry', '/frigo'])('stays hidden on %s', (path) => {
    renderAt(path)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})
