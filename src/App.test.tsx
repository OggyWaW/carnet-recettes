import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('renders bottom nav', () => {
    render(<App />)
    expect(screen.getByRole('link', { name: 'Mes recettes' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Catalogue' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Semaine' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Courses' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ajouter une recette' })).toBeInTheDocument()
  })

  it('opens the recipe list by default', async () => {
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Mes recettes' })).toBeInTheDocument()
  })
})
