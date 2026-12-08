import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, RouterProvider, Routes, createMemoryRouter } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { db } from '../data/db'
import { setHistoryIndex } from '../test/history'
import { CookingMode } from './CookingMode'

function renderCooking(id = 'curry') {
  return render(
    <MemoryRouter initialEntries={[`/recette/${id}/cuisine`]}>
      <Routes>
        <Route path="/recette/:id" element={<p>Fiche</p>} />
        <Route path="/recette/:id/cuisine" element={<CookingMode />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('CookingMode', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    await db.recipes.put(CURRY)
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
    setHistoryIndex(0)
  })

  it('scales step quantities and ingredients to the chosen servings', async () => {
    await db.recipes.put({ ...CURRY, steps: [{ id: 's', text: 'Verser le riz ({200 g}).' }] })
    render(
      <MemoryRouter initialEntries={['/recette/curry/cuisine?parts=8']}>
        <Routes>
          <Route path="/recette/:id/cuisine" element={<CookingMode />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Verser le riz (400 g).')).toBeInTheDocument()
    expect(screen.getByText('Ingrédients (8 parts)')).toBeInTheDocument()
  })

  it('walks through the steps', async () => {
    const user = userEvent.setup()
    renderCooking()
    expect(await screen.findByText('Étape 1 sur 5')).toBeInTheDocument()
    expect(screen.getByText(CURRY.steps[0].text)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Suivante' }))
    expect(screen.getByText('Étape 2 sur 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Précédente' })).toBeEnabled()
  })

  it('keeps a step timer running while browsing other steps', async () => {
    const user = userEvent.setup()
    renderCooking()
    await screen.findByText('Étape 1 sur 5')
    expect(screen.getByTestId('clock')).toHaveTextContent('05:00')

    await user.click(screen.getByRole('button', { name: 'Démarrer le minuteur' }))
    await user.click(screen.getByRole('button', { name: 'Suivante' }))
    act(() => vi.advanceTimersByTime(60_000))

    expect(screen.getByRole('button', { name: /Étape 1 : 04:00/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Précédente' }))
    expect(screen.getByTestId('clock')).toHaveTextContent('04:00')
  })

  it('announces a finished timer', async () => {
    const user = userEvent.setup()
    renderCooking()
    await screen.findByText('Étape 1 sur 5')
    await user.click(screen.getByRole('button', { name: 'Démarrer le minuteur' }))
    act(() => vi.advanceTimersByTime(300_000))
    expect(screen.getByRole('status')).toHaveTextContent('Minuteur de l’étape 1 terminé')
  })

  it('hides the timer for a step without one and finishes on the last step', async () => {
    const user = userEvent.setup()
    renderCooking()
    await screen.findByText('Étape 1 sur 5')
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Suivante' }))
    expect(screen.getByText('Étape 5 sur 5')).toBeInTheDocument()
    expect(screen.queryByTestId('clock')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Terminer' }))
    expect(await screen.findByText('Fiche')).toBeInTheDocument()
  })

  it('offers a timer for a duration written in the step', async () => {
    await db.recipes.put({ ...CURRY, steps: [{ id: 's', text: 'Enfourner 35 min.' }] })
    renderCooking()
    expect(await screen.findByTestId('clock')).toHaveTextContent('35:00')
    expect(screen.getByRole('button', { name: 'Démarrer le minuteur' })).toBeInTheDocument()
  })

  it('lists the ingredients a step uses, with the quantity when only this step uses it', async () => {
    await db.recipes.put({
      ...CURRY,
      servings: 2,
      ingredients: [
        { id: 'l', label: 'Lardons', quantity: 200, unit: 'g' },
        { id: 'h', label: 'Huile', quantity: 2, unit: 'cas' },
        { id: 'p', label: 'Pâtes', quantity: 250, unit: 'g' },
      ],
      steps: [
        { id: 'a', text: 'Chauffer {1 c. à soupe} d’huile et dorer {200 g} de lardons.' },
        { id: 'b', text: 'Ajouter {1 c. à soupe} d’huile.' },
      ],
    })
    renderCooking()
    const uses = await screen.findByRole('list', { name: 'Ingrédients de l’étape' })
    expect([...uses.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Lardons · 200 g', 'Huile'])
  })

  it('Terminer goes back to the recipe without stacking history', async () => {
    const user = userEvent.setup()
    const router = createMemoryRouter(
      [
        { path: '/', element: <p>Liste</p> },
        { path: '/recette/:id', element: <p>Fiche</p> },
        { path: '/recette/:id/cuisine', element: <CookingMode /> },
      ],
      { initialEntries: ['/', '/recette/curry', '/recette/curry/cuisine'], initialIndex: 2 },
    )
    setHistoryIndex(2)
    render(<RouterProvider router={router} />)
    await screen.findByText('Étape 1 sur 5')
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Suivante' }))
    await user.click(screen.getByRole('button', { name: 'Terminer' }))
    expect(await screen.findByText('Fiche')).toBeInTheDocument()
    await act(() => router.navigate(-1))
    expect(await screen.findByText('Liste')).toBeInTheDocument()
  })

  it('invites to add steps when there are none', async () => {
    await db.recipes.put({ ...CURRY, steps: [] })
    renderCooking()
    expect(await screen.findByText('Cette recette n’a pas encore d’étapes.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ajouter des étapes' })).toHaveAttribute('href', '/recette/curry/modifier')
  })
})
