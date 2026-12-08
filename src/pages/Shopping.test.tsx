import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOODS } from '../domain/__fixtures__/foods'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { addToShopping, getShopping } from '../data/shopping'
import { RecipeDetail } from './RecipeDetail'
import { Shopping } from './Shopping'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/courses" element={<Shopping />} />
        <Route path="/recette/:id" element={<RecipeDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Shopping', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    await db.meta.clear()
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('invites to add recipes when the list is empty', async () => {
    renderAt('/courses')
    expect(await screen.findByText('Ta liste est vide. Ajoute une recette depuis sa fiche.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir les recettes' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Profil et suivi' })).toHaveAttribute('href', '/suivi')
  })

  it('adds a recipe from its detail screen with the chosen servings', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderAt('/recette/curry')
    await user.click(await screen.findByRole('button', { name: 'Une part de plus' }))
    await user.click(screen.getByRole('button', { name: 'Ajouter aux courses' }))
    expect(await screen.findByText('Ajoutée aux courses pour 5 parts.')).toBeInTheDocument()
    expect((await getShopping()).entries).toMatchObject([{ recipeId: 'curry', servings: 5 }])
  })

  it('lists aggregated items by group and keeps checks after reload', async () => {
    await db.recipes.put(CURRY)
    await addToShopping(CURRY, 4)
    const user = userEvent.setup()
    const first = renderAt('/courses')
    expect(await screen.findByRole('heading', { name: 'Légumineuses' })).toBeInTheDocument()
    expect(screen.getByText('Curry de pois chiches au lait de coco')).toBeInTheDocument()
    expect(screen.getByText('4 parts')).toBeInTheDocument()
    const pois = await screen.findByRole('checkbox', { name: /Pois chiches cuits/ })
    expect(pois).toHaveAccessibleName('Pois chiches cuits 480 g')
    await user.click(pois)
    // La case suit la base : cochée une fois l'écriture IndexedDB faite.
    await waitFor(() => expect(pois).toBeChecked())

    first.unmount()
    renderAt('/courses')
    expect(await screen.findByRole('checkbox', { name: /Pois chiches cuits/ })).toBeChecked()
  })

  it('removes a recipe from the list', async () => {
    await db.recipes.put(CURRY)
    await addToShopping(CURRY, 4)
    const user = userEvent.setup()
    renderAt('/courses')
    await user.click(await screen.findByRole('button', { name: 'Retirer Curry de pois chiches au lait de coco de la liste' }))
    expect(await screen.findByText('Ta liste est vide. Ajoute une recette depuis sa fiche.')).toBeInTheDocument()
  })

  it('empties the list after confirmation', async () => {
    await db.recipes.put(CURRY)
    await addToShopping(CURRY, 4)
    const user = userEvent.setup()
    renderAt('/courses')
    await user.click(await screen.findByRole('button', { name: 'Vider la liste' }))
    await user.click(screen.getByRole('button', { name: 'Oui, vider' }))
    expect(await screen.findByText('Ta liste est vide. Ajoute une recette depuis sa fiche.')).toBeInTheDocument()
  })

  it('unchecks the items of a recipe added again', async () => {
    await db.recipes.put(CURRY)
    await addToShopping(CURRY, 4)
    const user = userEvent.setup()
    const view = renderAt('/courses')
    const pois = await screen.findByRole('checkbox', { name: /Pois chiches cuits/ })
    await user.click(pois)
    await waitFor(() => expect(pois).toBeChecked())
    view.unmount()
    await addToShopping(CURRY, 4)
    renderAt('/courses')
    expect(await screen.findByRole('checkbox', { name: /Pois chiches cuits/ })).not.toBeChecked()
  })
})
