import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOOD_MAP, FOODS } from '../domain/__fixtures__/foods'
import { computeNutrition } from '../domain/nutrition'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import type { Recipe, Status } from '../domain/types'
import { RecipeList } from './RecipeList'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])

function renderList(status: Status = 'approuvee') {
  return render(
    <MemoryRouter>
      <RecipeList status={status} />
    </MemoryRouter>,
  )
}

const COOKIES: Recipe = { ...CURRY, id: 'cookies', name: 'Cookies', status: 'a-tester', tags: ['Goûter'], ingredients: [] }

describe('RecipeList', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it.each(['approuvee', 'a-tester'] as const)('opens the profile instead of the settings (%s)', async (status) => {
    renderList(status)
    expect(await screen.findByRole('link', { name: 'Profil et suivi' })).toHaveAttribute('href', '/suivi')
    expect(screen.queryByRole('link', { name: 'Réglages' })).not.toBeInTheDocument()
  })

  it('shows the empty state of Mes recettes', async () => {
    await db.recipes.put(COOKIES)
    renderList('approuvee')
    expect(await screen.findByText('Aucune recette validée. Teste une recette du Catalogue ou ajoute la tienne.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ajouter une recette' })).toHaveAttribute('href', '/nouvelle?dans=approuvee')
  })

  it('shows the empty state of the Catalogue', async () => {
    await db.recipes.put(CURRY)
    renderList('a-tester')
    expect(await screen.findByText('Le catalogue est vide. Ajoute une recette à tester avec le + .')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ajouter une recette' })).toHaveAttribute('href', '/nouvelle?dans=a-tester')
  })

  it.each(['approuvee', 'a-tester'] as const)('opens the fridge from the %s list, even empty', async (status) => {
    renderList(status)
    expect(await screen.findByRole('link', { name: 'Frigo' })).toHaveAttribute('href', '/frigo')
  })

  it('shows only the recipes of its space', async () => {
    await db.recipes.bulkPut([CURRY, COOKIES])
    const { unmount } = renderList('approuvee')
    expect(await screen.findByRole('heading', { name: 'Mes recettes' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Curry/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Cookies/ })).not.toBeInTheDocument()
    expect(screen.getByText('1 recette')).toBeInTheDocument()
    unmount()

    renderList('a-tester')
    expect(await screen.findByRole('heading', { name: 'Catalogue' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Cookies/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Curry/ })).not.toBeInTheDocument()
  })

  it('has no status chips and offers only the tags of its space', async () => {
    await db.recipes.bulkPut([CURRY, COOKIES])
    renderList('approuvee')
    await screen.findByRole('link', { name: /Curry/ })
    const chips = screen.getByRole('group', { name: 'Filtres' })
    for (const name of ['Mes recettes', 'Catalogue', 'Approuvée', 'À tester', 'Goûter']) {
      expect(within(chips).queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('shows recipe cards with total time and kcal per serving, without status', async () => {
    await db.recipes.put(CURRY)
    renderList()
    const card = await screen.findByRole('link', { name: /Curry de pois chiches/ })
    expect(card).toHaveAttribute('href', '/recette/curry')
    expect(card).not.toHaveTextContent('Mes recettes')
    expect(card).toHaveTextContent('35 min')
    const expected = Math.round(computeNutrition(CURRY, FOOD_MAP).perServing.kcal)
    expect(await screen.findByText(`${expected} kcal / part`)).toBeInTheDocument()
  })

  describe('Catalogue list', () => {
    const SOUPE: Recipe = { ...CURRY, id: 'soupe', name: 'Velouté de potimarron', status: 'a-tester', tags: ['Entrée', 'Soupe', 'Healthy'], equipment: ['Cookeo', 'Mixeur plongeant'] }
    const BURGER: Recipe = { ...CURRY, id: 'burger', name: 'Burger maison', status: 'a-tester', tags: ['Plat', 'Cheat meal'], equipment: ['Poêle'] }
    const DAHL: Recipe = { ...CURRY, id: 'dahl', name: 'Dahl de lentilles', status: 'a-tester', tags: ['Plat', 'Healthy'], equipment: ['Cookeo'] }

    beforeEach(async () => {
      await db.recipes.bulkPut([SOUPE, BURGER, DAHL, CURRY])
    })

    it('shows a compact list grouped by category', async () => {
      renderList('a-tester')
      expect(await screen.findByRole('heading', { level: 2, name: 'Entrées (1)' })).toBeInTheDocument()
      expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Entrées (1)', 'Plats (2)'])
      const plats = screen.getByRole('list', { name: 'Plats' })
      expect(within(plats).getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['/recette/burger', '/recette/dahl'])
      const row = within(screen.getByRole('list', { name: 'Entrées' })).getByRole('link', { name: /Velouté de potimarron/ })
      expect(row).toHaveTextContent('35 min')
      expect(row).toHaveTextContent('Cookeo')
      expect(row).toHaveTextContent('Healthy')
      expect(await within(row).findByText(/kcal \/ part/)).toBeInTheDocument()
    })

    it('filters by category and by style', async () => {
      const user = userEvent.setup()
      renderList('a-tester')
      const categories = await screen.findByRole('group', { name: 'Catégories' })
      expect(within(categories).getByRole('button', { name: 'Tout' })).toHaveAttribute('aria-pressed', 'true')
      await user.click(within(categories).getByRole('button', { name: 'Plats' }))
      expect(screen.queryByRole('link', { name: /Velouté/ })).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: /Burger/ })).toBeInTheDocument()

      await user.click(within(screen.getByRole('group', { name: 'Style' })).getByRole('button', { name: 'Healthy' }))
      expect(screen.queryByRole('link', { name: /Burger/ })).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: /Dahl/ })).toBeInTheDocument()

      await user.click(within(categories).getByRole('button', { name: 'Tout' }))
      expect(screen.getByRole('link', { name: /Velouté/ })).toBeInTheDocument()
    })

    it('keeps the mosaic in Mes recettes', async () => {
      renderList('approuvee')
      await screen.findByRole('link', { name: /Curry/ })
      expect(screen.queryByRole('group', { name: 'Catégories' })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
    })
  })

  it('searches through ingredients and filters by tag', async () => {
    await db.recipes.bulkPut([CURRY, { ...COOKIES, status: 'approuvee', tags: ['Dessert'] }])
    const user = userEvent.setup()
    renderList()
    await screen.findByRole('link', { name: /Cookies/ })

    await user.type(screen.getByRole('searchbox'), 'pois chiche')
    expect(screen.queryByRole('link', { name: /Cookies/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Curry/ })).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox'))
    await user.click(screen.getByRole('button', { name: 'Dessert' }))
    expect(screen.getByRole('button', { name: 'Dessert' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('link', { name: /Curry/ })).not.toBeInTheDocument()
  })

  it('offers to clear filters when nothing matches', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderList()
    await screen.findByRole('link', { name: /Curry/ })
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('Aucune recette ne correspond.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Effacer les filtres' }))
    expect(screen.getByRole('link', { name: /Curry/ })).toBeInTheDocument()
  })
})
