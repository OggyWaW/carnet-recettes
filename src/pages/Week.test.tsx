import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import type { Recipe } from '../domain/types'
import { db } from '../data/db'
import { getShopping } from '../data/shopping'
import { getWeek, planRecipe } from '../data/week'
import { Week } from './Week'

const SALADE: Recipe = { ...CURRY, id: 'salade', name: 'Salade à tester', status: 'a-tester', servings: 2 }

function Address() {
  const { search } = useLocation()
  return <output data-testid="address">{search}</output>
}

function renderAt(path = '/semaine') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/semaine"
          element={
            <>
              <Week />
              <Address />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

const day = (name: string) => screen.getByRole('region', { name })

describe('Week', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12)) // mardi 8 décembre
    await db.recipes.clear()
    await db.meta.clear()
    await db.recipes.bulkPut([CURRY, SALADE])
  })

  afterEach(() => vi.useRealTimers())

  it('shows the current week from Monday, today highlighted', async () => {
    renderAt()
    expect(await screen.findByRole('heading', { level: 1, name: 'Semaine du 7 décembre' })).toBeInTheDocument()
    const days = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(days).toEqual(['Lundi 7', 'Mardi 8', 'Mercredi 9', 'Jeudi 10', 'Vendredi 11', 'Samedi 12', 'Dimanche 13'])
    expect(day('Mardi 8')).toHaveAttribute('aria-current', 'date')
    expect(within(day('Mardi 8')).getByText('Aujourd’hui')).toBeInTheDocument()
    expect(day('Lundi 7')).not.toHaveAttribute('aria-current')
  })

  it('moves between weeks, kept in the address', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(await screen.findByRole('button', { name: 'Semaine suivante' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Semaine du 14 décembre' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent('?du=2026-12-14')
    await user.click(screen.getByRole('button', { name: 'Semaine précédente' }))
    await user.click(screen.getByRole('button', { name: 'Semaine précédente' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Semaine du 30 novembre' })).toBeInTheDocument()
  })

  it('opens the week of any day given in the address', async () => {
    renderAt('/semaine?du=2026-12-17')
    expect(await screen.findByRole('heading', { level: 1, name: 'Semaine du 14 décembre' })).toBeInTheDocument()
  })

  it('adds a recipe to a meal with chosen servings', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(await screen.findByRole('button', { name: 'Ajouter une recette à mardi 8 soir' }))
    const picker = screen.getByRole('dialog', { name: 'Choisir une recette pour mardi 8 soir' })
    expect(within(picker).getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Mes recettes', 'Catalogue'])
    await user.click(within(picker).getByRole('button', { name: /Curry de pois chiches/ }))
    await user.click(within(picker).getByRole('button', { name: 'Une part de moins' }))
    await user.click(within(picker).getByRole('button', { name: 'Une part de moins' }))
    await user.click(within(picker).getByRole('button', { name: 'Ajouter' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const link = await within(day('Mardi 8')).findByRole('link', { name: `${CURRY.name} · ${CURRY.servings - 2} parts` })
    expect(link).toHaveAttribute('href', `/recette/curry?parts=${CURRY.servings - 2}`)
  })

  it('searches recipes in the picker', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(await screen.findByRole('button', { name: 'Ajouter une recette à lundi 7 midi' }))
    const picker = screen.getByRole('dialog')
    await user.type(within(picker).getByRole('searchbox'), 'salade')
    expect(within(picker).queryByRole('button', { name: /Curry/ })).not.toBeInTheDocument()
    expect(within(picker).getByRole('button', { name: /Salade à tester/ })).toBeInTheDocument()
    await user.click(within(picker).getByRole('button', { name: 'Annuler' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('marks catalogue recipes and removes a recipe without confirmation', async () => {
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'salade', servings: 2 })
    const user = userEvent.setup()
    renderAt()
    const wednesday = await screen.findByRole('region', { name: 'Mercredi 9' })
    expect(await within(wednesday).findByText('(Catalogue)')).toBeInTheDocument()
    await user.click(within(wednesday).getByRole('button', { name: 'Retirer Salade à tester de mercredi 9 midi' }))
    await waitFor(() => expect(within(wednesday).queryByRole('link', { name: /Salade à tester/ })).not.toBeInTheDocument())
    expect((await getWeek()).slots[0].deletedAt).toBeDefined()
  })

  it('hides a deleted recipe', async () => {
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'salade', servings: 2 })
    await db.recipes.put({ ...SALADE, deletedAt: '2026-12-08T10:00:00.000Z' })
    renderAt()
    await screen.findByRole('region', { name: 'Mercredi 9' })
    expect(screen.queryByText(/Salade à tester/)).not.toBeInTheDocument()
  })

  it('sends the week to Courses', async () => {
    await planRecipe({ date: '2026-12-10', meal: 'soir', recipeId: 'curry', servings: 4 })
    const user = userEvent.setup()
    renderAt()
    await screen.findByRole('link', { name: /Curry/ })
    await user.click(screen.getByRole('button', { name: 'Envoyer la semaine aux courses' }))
    expect(await screen.findByText('1 recette envoyée aux courses.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir la liste' })).toHaveAttribute('href', '/courses')
    expect((await getShopping()).entries.map((e) => [e.recipeId, e.servings])).toEqual([['curry', 4]])
  })

  it('says when there is nothing to send', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(await screen.findByRole('button', { name: 'Envoyer la semaine aux courses' }))
    expect(await screen.findByText('Aucune recette à venir cette semaine.')).toBeInTheDocument()
  })
})
