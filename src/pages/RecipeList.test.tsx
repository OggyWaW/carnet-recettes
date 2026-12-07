import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOOD_MAP, FOODS } from '../domain/__fixtures__/foods'
import { computeNutrition } from '../domain/nutrition'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { RecipeList } from './RecipeList'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])

function renderList() {
  return render(
    <MemoryRouter>
      <RecipeList />
    </MemoryRouter>,
  )
}

describe('RecipeList', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('shows an empty state inviting to add a recipe', async () => {
    renderList()
    expect(await screen.findByText('Aucune recette. Ajoute ta première recette.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Créer ma première recette' })).toHaveAttribute('href', '/nouvelle')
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

  it('searches through ingredients and filters by tag', async () => {
    await db.recipes.bulkPut([
      CURRY,
      { ...CURRY, id: 'cookies', name: 'Cookies', tags: ['Dessert'], ingredients: [] },
    ])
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
