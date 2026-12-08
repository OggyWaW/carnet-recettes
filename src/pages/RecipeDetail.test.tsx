import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, RouterProvider, Routes, createMemoryRouter } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOOD_MAP, FOODS } from '../domain/__fixtures__/foods'
import { computeNutrition } from '../domain/nutrition'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { getWeek, planRecipe } from '../data/week'
import { decodeShare } from '../domain/share'
import type { Recipe } from '../domain/types'
import { RecipeDetail } from './RecipeDetail'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])

function renderDetail(id = 'curry') {
  return render(
    <MemoryRouter initialEntries={[`/recette/${id}`]}>
      <Routes>
        <Route path="/recette/:id" element={<RecipeDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

const ingredientQty = (label: string) => {
  const row = screen.getByText(label).closest('li')!
  return within(row).getByTestId('qty').textContent
}

describe('RecipeDetail', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('shows the recipe with times, equipment, steps and remarks', async () => {
    await db.recipes.put(CURRY)
    renderDetail()
    expect(await screen.findByRole('heading', { level: 1, name: CURRY.name })).toBeInTheDocument()
    expect(screen.getByText('35 min')).toBeInTheDocument()
    expect(screen.getByText('Cocotte')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').some((li) => li.textContent?.includes('Ajouter la pâte de curry'))).toBe(true)
    expect(screen.getByText(/demi citron vert/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mode cuisine' })).toHaveAttribute('href', '/recette/curry/cuisine')
    expect(screen.getByRole('link', { name: 'Modifier la recette' })).toHaveAttribute('href', '/recette/curry/modifier')
  })

  describe('Planifier', () => {
    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 8, 12)) // mardi 8 décembre
      await db.meta.clear()
      await db.recipes.put(CURRY)
    })
    afterEach(() => vi.useRealTimers())

    it('offers this week and next one, past meals disabled', async () => {
      const user = userEvent.setup()
      renderDetail()
      await user.click(await screen.findByRole('button', { name: 'Planifier' }))
      const panel = screen.getByRole('dialog', { name: `Planifier ${CURRY.name}` })
      expect(within(panel).getByText('Semaine du 7 décembre')).toBeInTheDocument()
      expect(within(panel).getByRole('button', { name: 'lundi 7 midi' })).toBeDisabled()
      expect(within(panel).getByRole('button', { name: 'lundi 7 soir' })).toBeDisabled()
      expect(within(panel).getByRole('button', { name: 'mardi 8 soir' })).toBeEnabled()
      expect(within(panel).getByRole('button', { name: 'Semaine précédente' })).toBeDisabled()
      await user.click(within(panel).getByRole('button', { name: 'Semaine suivante' }))
      expect(within(panel).getByRole('button', { name: 'dimanche 20 soir' })).toBeEnabled()
      expect(within(panel).getByRole('button', { name: 'Semaine suivante' })).toBeDisabled()

      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Planifier' })).toHaveFocus())
    })

    it('plans once on a quick double tap', async () => {
      const user = userEvent.setup()
      renderDetail()
      await user.click(await screen.findByRole('button', { name: 'Planifier' }))
      const panel = screen.getByRole('dialog')
      await user.click(within(panel).getByRole('button', { name: 'jeudi 10 soir' }))
      await user.dblClick(within(panel).getByRole('button', { name: /^Planifier jeudi 10 soir/ }))
      await screen.findByText(/Planifiée jeudi 10 décembre/)
      expect((await getWeek()).slots).toHaveLength(1)
    })

    it('shows what is already planned', async () => {
      await planRecipe({ date: '2026-12-09', meal: 'soir', recipeId: 'curry', servings: 2 })
      const user = userEvent.setup()
      renderDetail()
      await user.click(await screen.findByRole('button', { name: 'Planifier' }))
      expect(await within(screen.getByRole('dialog')).findByRole('button', { name: `mercredi 9 soir, déjà : ${CURRY.name}` })).toBeEnabled()
    })

    it('plans the recipe on the chosen meal with chosen servings', async () => {
      const user = userEvent.setup()
      renderDetail()
      await user.click(await screen.findByRole('button', { name: 'Planifier' }))
      const panel = screen.getByRole('dialog')
      expect(within(panel).getByRole('button', { name: 'Choisis un repas' })).toBeDisabled()
      await user.click(within(panel).getByRole('button', { name: 'jeudi 10 midi' }))
      expect(within(panel).getByRole('button', { name: 'jeudi 10 midi' })).toHaveAttribute('aria-pressed', 'true')
      await user.click(within(panel).getByRole('button', { name: 'Une part de moins' }))
      await user.click(within(panel).getByRole('button', { name: 'Planifier jeudi 10 midi · 3 parts' }))

      expect(await screen.findByText('Planifiée jeudi 10 décembre, midi, pour 3 parts.')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Voir la semaine' })).toHaveAttribute('href', '/semaine')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const [slot] = (await getWeek()).slots
      expect(slot).toMatchObject({ date: '2026-12-10', meal: 'midi', recipeId: 'curry', servings: 3 })
    })
  })

  it('shows the recipe initial in the hero when there is no photo', async () => {
    await db.recipes.put({ ...CURRY, photoId: undefined })
    renderDetail()
    await screen.findByRole('heading', { level: 1, name: CURRY.name })
    expect(screen.getByTestId('hero')).toHaveTextContent(CURRY.name[0].toLocaleUpperCase('fr'))
  })

  it('scales quantities and total kcal with servings, keeps kcal per serving', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderDetail()
    const rawPer = computeNutrition(CURRY, FOOD_MAP).perServing.kcal
    const per = Math.round(rawPer)
    expect(await screen.findByTestId('kcal-per-serving')).toHaveTextContent(String(per))
    expect(ingredientQty('Pois chiches cuits')).toBe('480 g')

    await user.click(screen.getByRole('button', { name: 'Une part de plus' }))
    await user.click(screen.getByRole('button', { name: 'Une part de plus' }))

    expect(screen.getByTestId('servings')).toHaveTextContent('6')
    expect(ingredientQty('Pois chiches cuits')).toBe('720 g')
    expect(ingredientQty('Oignon')).toBe('1,5 pièce')
    expect(screen.getByTestId('kcal-per-serving')).toHaveTextContent(String(per))
    expect(screen.getByTestId('kcal-total')).toHaveTextContent(`${Math.round(rawPer * 6)} kcal pour 6 parts`)
  })

  it('keeps the chosen servings when coming back with the browser back button', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    const router = createMemoryRouter(
      [
        { path: '/recette/:id', element: <RecipeDetail /> },
        { path: '/recette/:id/cuisine', element: <p>Cuisine</p> },
      ],
      { initialEntries: ['/recette/curry'] },
    )
    render(<RouterProvider router={router} />)

    await user.click(await screen.findByRole('button', { name: 'Une part de plus' }))
    await user.click(screen.getByRole('link', { name: 'Mode cuisine' }))
    await screen.findByText('Cuisine')
    await act(() => router.navigate(-1))

    expect(await screen.findByTestId('servings')).toHaveTextContent('5')
  })

  it('goes back to the list of its space when opened directly', async () => {
    await db.recipes.put({ ...CURRY, status: 'a-tester' })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/recette/curry']}>
        <Routes>
          <Route path="/catalogue" element={<p>Liste du catalogue</p>} />
          <Route path="/recette/:id" element={<RecipeDetail />} />
        </Routes>
      </MemoryRouter>,
    )
    await user.click(await screen.findByRole('button', { name: 'Retour' }))
    expect(await screen.findByText('Liste du catalogue')).toBeInTheDocument()
  })

  it('marks catalogue recipes and keeps them in one tap', async () => {
    await db.recipes.put({ ...CURRY, status: 'a-tester' })
    const user = userEvent.setup()
    renderDetail()
    expect(await screen.findByText('Catalogue')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Je l’ai testée, je la garde' }))

    expect(await screen.findByText('Ajoutée à Mes recettes')).toBeInTheDocument()
    expect((await db.recipes.get('curry'))?.status).toBe('approuvee')
    expect(screen.queryByText('Catalogue')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Je l’ai testée, je la garde' })).not.toBeInTheDocument()

    // Remise au catalogue juste après : le message ne doit plus mentir.
    await user.click(screen.getByRole('button', { name: 'Remettre dans le catalogue' }))
    expect(await screen.findByText('Catalogue')).toBeInTheDocument()
    expect(screen.queryByText('Ajoutée à Mes recettes')).not.toBeInTheDocument()
  })

  it('removes a catalogue recipe and its photo after confirmation', async () => {
    await db.recipes.put({ ...CURRY, status: 'a-tester', photoId: 'p1' })
    await db.photos.put({ id: 'p1', blob: new Blob(['x']), synced: true })
    // La base de test ne restitue pas un vrai Blob : l'aperçu de la photo est simulé.
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:photo')
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    onTestFinished(() => {
      createUrl.mockRestore()
      revokeUrl.mockRestore()
    })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/recette/curry']}>
        <Routes>
          <Route path="/catalogue" element={<p>Liste du catalogue</p>} />
          <Route path="/recette/:id" element={<RecipeDetail />} />
        </Routes>
      </MemoryRouter>,
    )
    await user.click(await screen.findByRole('button', { name: 'Retirer du catalogue' }))
    expect((await db.recipes.get('curry'))?.deletedAt).toBeUndefined()
    await user.click(screen.getByRole('button', { name: 'Oui, retirer' }))

    expect(await screen.findByText('Liste du catalogue')).toBeInTheDocument()
    expect((await db.recipes.get('curry'))?.deletedAt).toBeDefined()
    expect(await db.photos.get('p1')).toBeUndefined()
  })

  it('puts a validated recipe back in the catalogue', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderDetail()
    await screen.findByRole('heading', { level: 1, name: CURRY.name })
    expect(screen.queryByText('Catalogue')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remettre dans le catalogue' }))
    await waitFor(async () => expect((await db.recipes.get('curry'))?.status).toBe('a-tester'))
    expect(await screen.findByText('Catalogue')).toBeInTheDocument()
  })

  it('links to the original recipe when there is one', async () => {
    await db.recipes.put({ ...CURRY, sourceUrl: 'https://exemple.fr/c' })
    const { unmount } = renderDetail()
    const link = await screen.findByRole('link', { name: 'Voir la recette d’origine' })
    expect(link).toHaveAttribute('href', 'https://exemple.fr/c')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
    unmount()

    await db.recipes.put({ ...CURRY, sourceUrl: 'javascript:alert(1)' })
    renderDetail()
    await screen.findByRole('heading', { level: 1, name: CURRY.name })
    expect(screen.queryByRole('link', { name: 'Voir la recette d’origine' })).not.toBeInTheDocument()
  })

  it('shows links in remarks as short links that do not widen the page', async () => {
    const url = 'https://commons.wikimedia.org/wiki/File:Tarte_aux_pommes_tres_tres_longue.jpg'
    await db.recipes.put({ ...CURRY, remarks: `Photo : Jean, CC BY-SA 4.0, via Wikimedia Commons (${url})` })
    renderDetail()
    const link = await screen.findByRole('link', { name: 'commons.wikimedia.org' })
    expect(link).toHaveAttribute('href', url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
    expect(screen.queryByText(new RegExp(url))).not.toBeInTheDocument()
    expect(link.closest('p')).toHaveTextContent('via Wikimedia Commons (commons.wikimedia.org)')
  })

  it('keeps servings between 1 and 12', async () => {
    await db.recipes.put({ ...CURRY, servings: 1 })
    renderDetail()
    expect(await screen.findByRole('button', { name: 'Une part de moins' })).toBeDisabled()
  })

  it('flags partial values with the missing ingredients', async () => {
    const recipe: Recipe = {
      ...CURRY,
      ingredients: CURRY.ingredients.map((i) => (i.label === 'Pâte de curry' ? { ...i, ciqualCode: undefined } : i)),
    }
    await db.recipes.put(recipe)
    renderDetail()
    expect(await screen.findByText('Valeurs partielles : Pâte de curry')).toBeInTheDocument()
  })

  it('says when the recipe does not exist or was deleted', async () => {
    await db.recipes.put({ ...CURRY, deletedAt: '2026-12-08T00:00:00.000Z' })
    renderDetail()
    expect(await screen.findByText('Cette recette n’existe plus.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour aux recettes' })).toHaveAttribute('href', '/')
  })
})

describe('RecipeDetail share button', () => {
  const setNavigator = (key: 'share' | 'clipboard', value: unknown) =>
    Object.defineProperty(navigator, key, { value, configurable: true, writable: true })

  beforeEach(async () => {
    await db.recipes.clear()
    await db.photos.clear()
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    setNavigator('share', undefined)
    setNavigator('clipboard', undefined)
  })

  it('shares a link to the shared page', async () => {
    const user = userEvent.setup()
    const share = vi.fn().mockResolvedValue(undefined)
    setNavigator('share', share)
    await db.recipes.put(CURRY)
    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'Partager la recette' }))
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({
        title: CURRY.name,
        text: `Recette : ${CURRY.name}`,
        url: expect.stringContaining(`${import.meta.env.BASE_URL}#/partage/`),
      }),
    )
    const url: string = share.mock.calls[0][0].url
    expect((await decodeShare(url.split('#/partage/')[1]))?.recipe.name).toBe(CURRY.name)
  })

  it('copies the link when the phone menu is missing', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    setNavigator('clipboard', { writeText })
    await db.recipes.put(CURRY)
    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'Partager la recette' }))
    expect(await screen.findByText('Lien copié')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#/partage/'))
  })

  it('says nothing when the share menu is closed', async () => {
    const user = userEvent.setup()
    const share = vi.fn().mockRejectedValue(new DOMException('fermé', 'AbortError'))
    const writeText = vi.fn()
    setNavigator('share', share)
    setNavigator('clipboard', { writeText })
    await db.recipes.put(CURRY)
    renderDetail()
    const button = await screen.findByRole('button', { name: 'Partager la recette' })
    await user.click(button)
    await waitFor(() => expect(button).not.toHaveAttribute('aria-busy', 'true'))
    expect(share).toHaveBeenCalled()
    expect(writeText).not.toHaveBeenCalled()
    expect(screen.queryByText('Lien copié')).toBeNull()
    expect(screen.queryByText(/Partage impossible/)).toBeNull()
  })

  it('shares without photo when the photo is not on this device', async () => {
    const user = userEvent.setup()
    const share = vi.fn().mockResolvedValue(undefined)
    setNavigator('share', share)
    await db.recipes.put({ ...CURRY, photoId: 'absente' })
    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'Partager la recette' }))
    await waitFor(() => expect(share).toHaveBeenCalled())
    const back = await decodeShare(share.mock.calls[0][0].url.split('#/partage/')[1])
    expect(back?.recipe.name).toBe(CURRY.name)
    expect(back?.photo).toBeUndefined()
  })
})
