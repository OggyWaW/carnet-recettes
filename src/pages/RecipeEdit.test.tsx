import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, RouterProvider, Routes, createMemoryRouter, useParams } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOODS } from '../domain/__fixtures__/foods'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { setHistoryIndex } from '../test/history'
import { RecipeEdit } from './RecipeEdit'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])

function DetailStub() {
  const { id } = useParams()
  return <p>Fiche {id}</p>
}

function renderAt(path: string | string[]) {
  const entries = Array.isArray(path) ? path : [path]
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/" element={<p>Liste</p>} />
        <Route path="/catalogue" element={<p>Liste du catalogue</p>} />
        <Route path="/nouvelle" element={<RecipeEdit />} />
        <Route path="/recette/:id" element={<DetailStub />} />
        <Route path="/recette/:id/modifier" element={<RecipeEdit />} />
      </Routes>
    </MemoryRouter>,
  )
}

const onlyRecipe = async () => {
  const all = await db.recipes.toArray()
  expect(all).toHaveLength(1)
  return all[0]
}

describe('RecipeEdit', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    setHistoryIndex(0)
  })

  it('refuses to save without a name', async () => {
    const user = userEvent.setup()
    renderAt('/nouvelle')
    await user.click(await screen.findByRole('button', { name: 'Enregistrer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Donne un nom à la recette.')
    expect(await db.recipes.count()).toBe(0)
  })

  it('creates a recipe with a Ciqual-linked ingredient, a step and a tag', async () => {
    const user = userEvent.setup()
    renderAt('/nouvelle')

    await user.type(await screen.findByLabelText('Nom'), 'Salade d’épinards')
    await user.type(screen.getByLabelText('Ajouter un ingrédient'), 'épin')
    await user.click(await screen.findByRole('option', { name: /Épinard, cru/ }))

    const row = screen.getByRole('group', { name: 'Ingrédient : Épinard' })
    expect(within(row).getByText('Ciqual : Épinard, cru')).toBeInTheDocument()
    const qty = within(row).getByLabelText('Quantité')
    await user.clear(qty)
    await user.type(qty, '150')

    await user.click(screen.getByRole('button', { name: 'Ajouter une étape' }))
    await user.type(screen.getByLabelText('Étape 1'), 'Laver les épinards.')
    await user.type(screen.getByLabelText('Minuteur de l’étape 1 (min)'), '5')

    await user.type(screen.getByLabelText('Ajouter un tag'), 'Rapide{Enter}')

    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    const saved = await onlyRecipe()
    expect(await screen.findByText(`Fiche ${saved.id}`)).toBeInTheDocument()
    expect(saved.name).toBe('Salade d’épinards')
    expect(saved.ingredients).toEqual([
      expect.objectContaining({ label: 'Épinard', quantity: 150, unit: 'g', ciqualCode: 'f-epinard' }),
    ])
    expect(saved.steps).toEqual([expect.objectContaining({ text: 'Laver les épinards.', timerSec: 300 })])
    expect(saved.tags).toEqual(['Rapide'])
  })

  it('adds an ingredient without Ciqual food', async () => {
    const user = userEvent.setup()
    renderAt('/nouvelle')
    await user.type(await screen.findByLabelText('Nom'), 'Test')
    await user.type(screen.getByLabelText('Ajouter un ingrédient'), 'Sauce maison')
    await user.click(screen.getByRole('option', { name: 'Ajouter « Sauce maison » sans aliment' }))
    expect(screen.getByRole('group', { name: 'Ingrédient : Sauce maison' })).toHaveTextContent('Aucun aliment Ciqual')
  })

  it('proposes the default piece weight and saves an edited weight', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderAt('/recette/curry/modifier')

    const row = await screen.findByRole('group', { name: 'Ingrédient : Oignon' })
    // Le poids par défaut arrive avec la table des aliments.
    await waitFor(() => expect(within(row).getByLabelText('Poids d’une pièce (g)')).toHaveValue('110'))
    const weight = within(row).getByLabelText('Poids d’une pièce (g)')

    await user.clear(weight)
    await user.type(weight, '150')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('Fiche curry')).toBeInTheDocument()
    const saved = await onlyRecipe()
    expect(saved.ingredients.find((i) => i.label === 'Oignon')?.gramsPerUnit).toBe(150)
    expect(saved.ingredients.find((i) => i.label === 'Ail')?.gramsPerUnit).toBeUndefined()
    expect(saved.createdAt).toBe(CURRY.createdAt)
  })

  it.each([
    ['approuvee', 'Liste'],
    ['a-tester', 'Liste du catalogue'],
  ] as const)('deletes after confirmation and returns to the list of its space (%s)', async (status, page) => {
    await db.recipes.put({ ...CURRY, status })
    const user = userEvent.setup()
    renderAt('/recette/curry/modifier')

    await user.click(await screen.findByRole('button', { name: 'Supprimer la recette' }))
    expect((await db.recipes.get('curry'))?.deletedAt).toBeUndefined()
    await user.click(screen.getByRole('button', { name: 'Oui, supprimer' }))

    expect(await screen.findByText(page)).toBeInTheDocument()
    expect((await db.recipes.get('curry'))?.deletedAt).toBeDefined()
  })

  it.each([
    ['/nouvelle?dans=approuvee', 'Mes recettes', 'approuvee'],
    ['/nouvelle', 'Catalogue', 'a-tester'],
  ] as const)('creates in the space given by the add button (%s)', async (path, pressed, status) => {
    const user = userEvent.setup()
    renderAt(path)
    const space = await screen.findByRole('group', { name: 'Espace' })
    expect(within(space).getByRole('button', { name: pressed })).toHaveAttribute('aria-pressed', 'true')
    await user.type(screen.getByLabelText('Nom'), 'Test')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await screen.findByText(/^Fiche /)
    expect((await onlyRecipe()).status).toBe(status)
  })

  it('saves the original link, trimmed, and clears it when emptied', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderAt('/recette/curry/modifier')
    const field = await screen.findByLabelText('Lien de la recette d’origine')
    await user.type(field, '  https://exemple.fr/r  ')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await screen.findByText('Fiche curry')
    expect((await onlyRecipe()).sourceUrl).toBe('https://exemple.fr/r')
  })

  it('adds https:// to a link typed without it', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderAt('/recette/curry/modifier')
    await user.type(await screen.findByLabelText('Lien de la recette d’origine'), 'www.marmiton.org/r')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await screen.findByText('Fiche curry')
    expect((await onlyRecipe()).sourceUrl).toBe('https://www.marmiton.org/r')
  })

  it('stores no link when the field is blank', async () => {
    await db.recipes.put({ ...CURRY, sourceUrl: 'https://exemple.fr/r' })
    const user = userEvent.setup()
    renderAt('/recette/curry/modifier')
    const field = await screen.findByLabelText('Lien de la recette d’origine')
    await user.clear(field)
    await user.type(field, '   ')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await screen.findByText('Fiche curry')
    expect((await onlyRecipe()).sourceUrl).toBeUndefined()
  })

  it('cancels without saving', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    renderAt('/recette/curry/modifier')
    const name = await screen.findByLabelText('Nom')
    await user.clear(name)
    await user.type(name, 'Autre nom')
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(await screen.findByText('Fiche curry')).toBeInTheDocument()
    expect((await db.recipes.get('curry'))?.name).toBe(CURRY.name)
  })

  it('returns to the recipe after editing, without stacking history', async () => {
    await db.recipes.put(CURRY)
    const user = userEvent.setup()
    const router = createMemoryRouter(
      [
        { path: '/', element: <p>Liste</p> },
        { path: '/recette/:id', element: <DetailStub /> },
        { path: '/recette/:id/modifier', element: <RecipeEdit /> },
      ],
      { initialEntries: ['/', '/recette/curry', '/recette/curry/modifier'], initialIndex: 2 },
    )
    setHistoryIndex(2)
    render(<RouterProvider router={router} />)
    await user.click(await screen.findByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Fiche curry')).toBeInTheDocument()
    await act(() => router.navigate(-1))
    expect(await screen.findByText('Liste')).toBeInTheDocument()
  })
})
