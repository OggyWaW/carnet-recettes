import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { RecipeCard } from './RecipeCard'

describe('RecipeCard', () => {
  it('shows a ? tile and "Sans nom" for a nameless recipe without photo', () => {
    const { container } = render(
      <MemoryRouter>
        <RecipeCard recipe={{ ...CURRY, name: '', photoId: undefined }} />
      </MemoryRouter>,
    )
    expect(screen.getByText('Sans nom')).toBeInTheDocument()
    expect(container.querySelector('.recipe-tile')).toHaveTextContent('?')
    expect(container.querySelector('.recipe-tile')).toHaveAttribute('aria-hidden', 'true')
  })
})
