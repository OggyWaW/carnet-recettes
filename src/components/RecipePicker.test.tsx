import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOODS } from '../domain/__fixtures__/foods'
import type { Recipe } from '../domain/types'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { getWeek, planRecipe } from '../data/week'
import { RecipePicker } from './RecipePicker'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])
const SALADE: Recipe = { ...CURRY, id: 'salade', name: 'Salade à tester', status: 'a-tester', servings: 2, tags: ['Entrée'], photoId: undefined }
const TARTE: Recipe = { ...CURRY, id: 'tarte', name: 'Tarte aux pommes', tags: ['Dessert'], photoId: undefined }

const live = async () => (await getWeek()).slots.filter((s) => !s.deletedAt)
const cardNames = (picker: HTMLElement) =>
  within(within(picker).getByRole('list', { name: 'Recettes' }))
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label'))

function open(onClose = vi.fn()) {
  render(<RecipePicker date="2026-12-09" meal="soir" onClose={onClose} />)
  return onClose
}

describe('RecipePicker', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12))
    await db.recipes.clear()
    await db.meta.clear()
    await db.recipes.bulkPut([CURRY, SALADE, TARTE])
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('adds several dishes to the same meal and can take one back', async () => {
    const user = userEvent.setup()
    open()
    const picker = screen.getByRole('dialog', { name: 'Choisir des recettes pour mercredi 9 soir' })
    expect(within(picker).getByText('Mercredi 9 · soir')).toBeInTheDocument()
    expect(within(picker).getByRole('status')).toHaveTextContent('Rien d’ajouté')

    await user.click(await within(picker).findByRole('button', { name: CURRY.name }))
    await user.click(within(picker).getByRole('button', { name: 'Desserts' }))
    await user.click(within(picker).getByRole('button', { name: TARTE.name }))

    await waitFor(() => expect(within(picker).getByRole('status')).toHaveTextContent('2 plats ajoutés'))
    expect((await live()).map((s) => [s.recipeId, s.servings, s.date, s.meal])).toEqual([
      ['curry', 4, '2026-12-09', 'soir'],
      ['tarte', 4, '2026-12-09', 'soir'],
    ])
    expect(within(picker).getByRole('button', { name: TARTE.name })).toHaveAttribute('aria-pressed', 'true')

    // Passé le délai du double appui, retoucher la carte retire le plat.
    await new Promise((r) => setTimeout(r, 450))
    await user.click(within(picker).getByRole('button', { name: TARTE.name }))
    await waitFor(async () => expect((await live()).map((s) => s.recipeId)).toEqual(['curry']))
    expect(within(picker).getByRole('status')).toHaveTextContent('1 plat ajouté')
  })

  it('opens on Mes recettes with Plats, filters by type, and toggles the filter off', async () => {
    const user = userEvent.setup()
    open()
    const picker = screen.getByRole('dialog')
    expect(within(picker).getByRole('button', { name: 'Mes recettes' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(picker).getByRole('button', { name: 'Plats' })).toHaveAttribute('aria-pressed', 'true')
    await within(picker).findByRole('button', { name: CURRY.name })
    expect(cardNames(picker)).toEqual([CURRY.name])
    await user.click(within(picker).getByRole('button', { name: 'Desserts' }))
    expect(cardNames(picker)).toEqual([TARTE.name])
    await user.click(within(picker).getByRole('button', { name: 'Desserts' }))
    expect(cardNames(picker)).toEqual([CURRY.name, TARTE.name])
  })

  it('searches every type inside the open tab', async () => {
    const user = userEvent.setup()
    open()
    const picker = screen.getByRole('dialog')
    await within(picker).findByRole('button', { name: CURRY.name })
    // Le panneau prend le focus, pas la recherche : le clavier du téléphone ne s'ouvre pas tout seul.
    expect(picker).toHaveFocus()
    await user.click(within(picker).getByRole('button', { name: 'Catalogue' }))
    expect(within(picker).queryByRole('list', { name: 'Recettes' })).not.toBeInTheDocument()
    await user.type(within(picker).getByRole('searchbox'), 'salade')
    expect(cardNames(picker)).toEqual([SALADE.name])
  })

  it('opens on Catalogue when Mes recettes is empty', async () => {
    await db.recipes.bulkDelete(['curry', 'tarte'])
    open()
    const picker = screen.getByRole('dialog')
    await waitFor(() => expect(within(picker).getByRole('button', { name: 'Catalogue' })).toHaveAttribute('aria-pressed', 'true'))
  })

  it('shows recently planned recipes, not deleted ones', async () => {
    await planRecipe({ date: '2026-12-01', meal: 'soir', recipeId: 'tarte', servings: 2 })
    await planRecipe({ date: '2026-12-02', meal: 'soir', recipeId: 'curry', servings: 2 })
    await db.recipes.put({ ...TARTE, deletedAt: '2026-12-08T10:00:00.000Z' })
    const user = userEvent.setup()
    open()
    const picker = screen.getByRole('dialog')
    const recent = await within(picker).findByRole('region', { name: 'Récemment planifiées' })
    expect(within(recent).getByRole('button', { name: CURRY.name })).toBeInTheDocument()
    await user.click(within(picker).getByRole('button', { name: 'Desserts' }))
    expect(within(picker).queryByRole('region', { name: 'Récemment planifiées' })).not.toBeInTheDocument()
  })

  it('creates one slot on a quick double tap', async () => {
    const user = userEvent.setup()
    open()
    const picker = screen.getByRole('dialog')
    await user.dblClick(await within(picker).findByRole('button', { name: CURRY.name }))
    await waitFor(async () => expect(await live()).toHaveLength(1))
    expect(within(picker).getByRole('status')).toHaveTextContent('1 plat ajouté')
  })

  it('shows durations and kcal, the initial tile without photo', async () => {
    const user = userEvent.setup()
    open()
    const picker = screen.getByRole('dialog')
    const curry = await within(picker).findByRole('button', { name: CURRY.name })
    await waitFor(() => expect(curry).toHaveTextContent('kcal / part'))
    await user.click(within(picker).getByRole('button', { name: 'Desserts' }))
    expect(within(picker).getByRole('button', { name: TARTE.name }).querySelector('.recipe-tile')).not.toBeNull()
  })

  it('shows no kcal without the food table', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('hors ligne')))
    open()
    const curry = await within(screen.getByRole('dialog')).findByRole('button', { name: CURRY.name })
    expect(curry).toHaveTextContent('min')
    expect(curry).not.toHaveTextContent('kcal')
  })

  it('closes with Terminé', async () => {
    const user = userEvent.setup()
    const onClose = open()
    await user.click(screen.getByRole('button', { name: 'Terminé' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('hands each tapped recipe to onPick once, without planning it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onPick = vi.fn()
    render(<RecipePicker date="2026-12-07" meal="midi" label="petit-déj" onClose={vi.fn()} onPick={onPick} />)
    const picker = screen.getByRole('dialog', { name: 'Choisir des recettes pour lundi 7 petit-déj' })
    const card = await within(picker).findByRole('button', { name: CURRY.name })
    await user.click(card)
    await user.click(card)
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 'curry' }))
    expect(screen.getByRole('status')).toHaveTextContent('1 plat ajouté')
    expect(await live()).toEqual([])
  })
})
