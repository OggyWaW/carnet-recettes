import { act, render, screen, waitFor, within } from '@testing-library/react'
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

  it('shows 10 days from today, today highlighted', async () => {
    renderAt()
    expect(await screen.findByRole('heading', { level: 1, name: 'Mes repas' })).toBeInTheDocument()
    expect(screen.getByText('8 → 17 déc.')).toBeInTheDocument()
    const days = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(days).toEqual(['Auj. 8', 'mer 9', 'jeu 10', 'ven 11', 'sam 12', 'dim 13', 'lun 14', 'mar 15', 'mer 16', 'jeu 17'])
    expect(day('Mardi 8')).toHaveAttribute('aria-current', 'date')
    expect(day('Mercredi 9')).not.toHaveAttribute('aria-current')
    expect(screen.queryByRole('button', { name: 'Aujourd’hui' })).not.toBeInTheDocument()
  })

  it('opens the profile from the top and each day’s journal from its pill', async () => {
    renderAt()
    await screen.findByRole('heading', { level: 1, name: 'Mes repas' })
    expect(screen.getByRole('link', { name: 'Profil et suivi' })).toHaveAttribute('href', '/suivi')
    expect(screen.getByRole('link', { name: 'Auj. 8' })).toHaveAttribute('href', '/journee/2026-12-08')
    expect(screen.getByRole('link', { name: 'mer 9' })).toHaveAttribute('href', '/journee/2026-12-09')
    // Les flèches sont sur la ligne des dates.
    const range = screen.getByText('8 → 17 déc.').parentElement!
    expect(within(range).getByRole('button', { name: 'Jours suivants' })).toBeInTheDocument()
    expect(within(range).getByRole('button', { name: 'Jours précédents' })).toBeInTheDocument()
  })

  it('moves by 10 days, kept in the address, and comes back to today', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(await screen.findByRole('button', { name: 'Jours suivants' }))
    expect(screen.getByText('18 → 27 déc.')).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent('?du=2026-12-18')
    await user.click(screen.getByRole('button', { name: 'Jours précédents' }))
    await user.click(screen.getByRole('button', { name: 'Jours précédents' }))
    expect(screen.getByText('28 nov. → 7 déc.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Aujourd’hui' }))
    expect(screen.getByText('8 → 17 déc.')).toBeInTheDocument()
    expect(screen.getByTestId('address')).toBeEmptyDOMElement()
  })

  it('starts on any day given in the address', async () => {
    renderAt('/semaine?du=2026-12-17')
    expect(await screen.findByText('17 → 26 déc.')).toBeInTheDocument()
  })


  it('changes the ingredients of a planned meal from its detail and marks it', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('hors ligne')))
    await planRecipe({ date: '2026-12-09', meal: 'soir', recipeId: 'curry', servings: 4 })
    renderAt()
    await user.click(await within(day('Mercredi 9')).findByRole('button', { name: /^Curry de pois chiches au lait de coco/ }))
    await user.click(screen.getByRole('button', { name: 'Modifier les ingrédients' }))
    await user.click(screen.getByRole('button', { name: 'Retirer Lait de coco' }))
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await within(day('Mercredi 9')).findByText('modifié')).toBeInTheDocument()
    expect((await getWeek()).slots[0].ingredients?.map((l) => l.label)).not.toContain('Lait de coco')
    expect(await db.recipes.get('curry')).toEqual(CURRY)
    vi.unstubAllGlobals()
  })
  it('adds a recipe to a meal with its usual servings', async () => {
    const user = userEvent.setup()
    renderAt()
    const add = await screen.findByRole('button', { name: 'Ajouter une recette à mardi 8 soir' })
    expect(add).toHaveTextContent('+ Ajouter')
    await user.click(add)
    const picker = screen.getByRole('dialog', { name: 'Choisir des recettes pour mardi 8 soir' })
    await user.click(await within(picker).findByRole('button', { name: CURRY.name }))
    await waitFor(() => expect(within(picker).getByRole('status')).toHaveTextContent('1 plat ajouté'))
    await user.click(within(picker).getByRole('button', { name: 'Terminé' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await within(day('Mardi 8')).findByRole('button', { name: `${CURRY.name}, 4 parts` })).toBeInTheDocument()
    // La case vide est devenue une carte : le focus va à son bouton +.
    const more = screen.getByRole('button', { name: 'Ajouter une recette à mardi 8 soir' })
    expect(more).toHaveTextContent('+')
    expect(more).not.toHaveTextContent('Ajouter')
    await waitFor(() => expect(more).toHaveFocus())
  })

  it('shows Rien de prévu on an empty meal and dishes in course order', async () => {
    await db.recipes.put({ ...CURRY, id: 'tarte', name: 'Tarte', tags: ['Dessert'] })
    await planRecipe({ date: '2026-12-09', meal: 'soir', recipeId: 'tarte', servings: 4 })
    await planRecipe({ date: '2026-12-09', meal: 'soir', recipeId: 'curry', servings: 4 })
    renderAt()
    const wednesday = await screen.findByRole('region', { name: 'Mercredi 9' })
    await within(wednesday).findByRole('button', { name: /Tarte/ })
    const dishes = within(wednesday)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'))
      .filter((n) => !n?.startsWith('Ajouter'))
    expect(dishes).toEqual([`${CURRY.name}, 4 parts`, 'Tarte, 4 parts'])
    expect(within(wednesday).getByText('Dessert · 4 p.')).toBeInTheDocument()
    expect(within(wednesday).getAllByText('+ Ajouter')).toHaveLength(1)
  })

  it('changes the servings of a dish and removes it without confirmation', async () => {
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'salade', servings: 2 })
    const user = userEvent.setup()
    renderAt()
    const wednesday = await screen.findByRole('region', { name: 'Mercredi 9' })
    await user.click(await within(wednesday).findByRole('button', { name: 'Salade à tester, 2 parts' }))
    expect(within(wednesday).getByText('Plat · 2 p.')).toBeInTheDocument()
    const sheet = screen.getByRole('dialog', { name: 'Salade à tester, mercredi 9 midi' })
    expect(within(sheet).getByRole('link', { name: 'Ouvrir la recette' })).toHaveAttribute('href', '/recette/salade')

    await user.click(within(sheet).getByRole('button', { name: 'Une part de plus' }))
    await waitFor(async () => expect((await getWeek()).slots[0].servings).toBe(3))
    expect(await within(wednesday).findByRole('button', { name: 'Salade à tester, 3 parts' })).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: 'Ouvrir la recette' })).toHaveAttribute('href', '/recette/salade?parts=3')

    await user.click(within(sheet).getByRole('button', { name: 'Retirer de mercredi 9 midi' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(within(wednesday).queryByRole('button', { name: /Salade à tester/ })).not.toBeInTheDocument()
    expect((await getWeek()).slots[0].deletedAt).toBeDefined()
    await waitFor(() => expect(within(wednesday).getByRole('button', { name: 'Ajouter une recette à mercredi 9 midi' })).toHaveFocus())
  })

  it('gives focus back to the dish when its detail closes', async () => {
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'curry', servings: 2 })
    const user = userEvent.setup()
    renderAt()
    const dish = await screen.findByRole('button', { name: `${CURRY.name}, 2 parts` })
    await user.click(dish)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(dish).toHaveFocus())
  })

  it('hides a deleted recipe', async () => {
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'salade', servings: 2 })
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'curry', servings: 2 })
    await db.recipes.put({ ...SALADE, deletedAt: '2026-12-08T10:00:00.000Z' })
    renderAt()
    // La recette encore là s'affiche : la semaine est chargée quand on vérifie l'absence de l'autre.
    await screen.findByRole('button', { name: /Curry/ })
    expect(screen.queryByText(/Salade à tester/)).not.toBeInTheDocument()
  })

  it('moves to the new day when the app comes back after midnight', async () => {
    vi.setSystemTime(new Date(2026, 11, 13, 23, 50)) // dimanche soir
    await planRecipe({ date: '2026-12-13', meal: 'soir', recipeId: 'curry', servings: 2 })
    const user = userEvent.setup()
    renderAt()
    expect(await screen.findByText('13 → 22 déc.')).toBeInTheDocument()
    vi.setSystemTime(new Date(2026, 11, 14, 8)) // lundi matin
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(await screen.findByText('14 → 23 déc.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Envoyer ces 10 jours aux courses' }))
    expect(await screen.findByText('Aucune recette à venir sur ces jours.')).toBeInTheDocument()
  })

  it('sends only the coming days, even on a week page opened yesterday', async () => {
    vi.setSystemTime(new Date(2026, 11, 13, 23, 50))
    await planRecipe({ date: '2026-12-13', meal: 'soir', recipeId: 'curry', servings: 2 })
    const user = userEvent.setup()
    renderAt('/semaine?du=2026-12-07')
    await screen.findByRole('button', { name: /Curry/ })
    vi.setSystemTime(new Date(2026, 11, 14, 8))
    await user.click(screen.getByRole('button', { name: 'Envoyer ces 10 jours aux courses' }))
    expect(await screen.findByText('Aucune recette à venir sur ces jours.')).toBeInTheDocument()
  })

  it('clears the message and the picker when the week changes', async () => {
    await planRecipe({ date: '2026-12-10', meal: 'soir', recipeId: 'curry', servings: 4 })
    const user = userEvent.setup()
    renderAt()
    await screen.findByRole('button', { name: /Curry/ })
    await user.click(screen.getByRole('button', { name: 'Envoyer ces 10 jours aux courses' }))
    await screen.findByText('1 recette envoyée aux courses.')
    await user.click(screen.getByRole('button', { name: 'Ajouter une recette à mardi 8 midi' }))
    await user.click(screen.getByRole('button', { name: 'Jours suivants' }))
    expect(screen.queryByText('1 recette envoyée aux courses.')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('offers no + on days older than 3 weeks', async () => {
    renderAt('/semaine?du=2026-11-16') // aujourd'hui mardi 8 décembre : le plus ancien jour gardé est le mardi 17 novembre
    const monday = await screen.findByRole('region', { name: 'Lundi 16' })
    expect(within(monday).queryByRole('button', { name: /Ajouter une recette/ })).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Mardi 17' })).getAllByRole('button', { name: /Ajouter une recette/ })).toHaveLength(2)
  })

  it('closes the picker with Escape and gives focus back to its +', async () => {
    const user = userEvent.setup()
    renderAt()
    const add = await screen.findByRole('button', { name: 'Ajouter une recette à mardi 8 midi' })
    await user.click(add)
    expect(screen.getByRole('dialog')).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(add).toHaveFocus())
  })

  it('sends the week to Courses', async () => {
    await planRecipe({ date: '2026-12-10', meal: 'soir', recipeId: 'curry', servings: 4 })
    const user = userEvent.setup()
    renderAt()
    await screen.findByRole('button', { name: /Curry/ })
    await user.click(screen.getByRole('button', { name: 'Envoyer ces 10 jours aux courses' }))
    expect(await screen.findByText('1 recette envoyée aux courses.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir la liste' })).toHaveAttribute('href', '/courses')
    expect((await getShopping()).entries.map((e) => [e.recipeId, e.servings])).toEqual([['curry', 4]])
  })

  it('says when there is nothing to send', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(await screen.findByRole('button', { name: 'Envoyer ces 10 jours aux courses' }))
    expect(await screen.findByText('Aucune recette à venir sur ces jours.')).toBeInTheDocument()
  })
})
