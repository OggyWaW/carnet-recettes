import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import type { Recipe } from '../domain/types'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { addManualEntry, addRecipeEntry, getTracking } from '../data/tracking'
import { getWeek, planRecipe } from '../data/week'
import { Day } from './Day'

// 1 kg d'un aliment à 100 kcal / 100 g pour 2 parts : 500 kcal, 50 g de protéines par part.
const ROWS = [['f', 'Test', 'x', 100, 10, 5, 2]]
const GRATIN: Recipe = { ...CURRY, id: 'gratin', name: 'Gratin', status: 'approuvee', servings: 2, ingredients: [{ id: 'i', label: 'Test', quantity: 1000, unit: 'g', ciqualCode: 'f' }] }

/** Texte sans les espaces fines insécables des milliers. */
const total = () => screen.getByTestId('day-total').textContent!.replace(/\s/g, ' ')

function renderDay(date = '2026-12-08') {
  return render(
    <MemoryRouter initialEntries={[`/journee/${date}`]}>
      <Routes>
        <Route path="/journee/:date" element={<Day />} />
        <Route path="/semaine" element={<p>Semaine</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Day', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12))
    await db.recipes.clear()
    await db.meta.clear()
    await db.recipes.put(GRATIN)
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ROWS }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('shows the planned meals of the day, one part each, with the totals', async () => {
    await planRecipe({ date: '2026-12-08', meal: 'midi', recipeId: 'gratin', servings: 4 })
    renderDay()
    expect(screen.getByRole('heading', { level: 1, name: 'Mardi 8 décembre' })).toBeInTheDocument()
    const midi = screen.getByRole('region', { name: 'Midi' })
    expect(await within(midi).findByText('Gratin')).toBeInTheDocument()
    expect(await within(midi).findByText('500 kcal')).toBeInTheDocument()
    expect(within(midi).getByRole('combobox', { name: 'Ma part : Gratin' })).toHaveDisplayValue('1 part')
    expect(total()).toBe('500 kcal')
    expect(screen.getByText('P 50 g · G 25 g · L 10 g')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Petit-déj', 'Midi', 'Soir', 'En-cas'])
  })

  it('changes my part, and « pas mangé » takes the meal out of the total', async () => {
    const user = userEvent.setup()
    await planRecipe({ date: '2026-12-08', meal: 'midi', recipeId: 'gratin', servings: 4 })
    renderDay()
    const select = await screen.findByRole('combobox', { name: 'Ma part : Gratin' })
    await vi.waitFor(() => expect(total()).toBe('500 kcal'))
    await user.selectOptions(select, '½ part')
    await vi.waitFor(() => expect(total()).toBe('250 kcal'))
    await user.selectOptions(select, 'pas mangé')
    await vi.waitFor(() => expect(total()).toBe('0 kcal'))
    expect(screen.getByText('Gratin').closest('li')).toHaveClass('day__line--skipped')
    // Le planning, lui, ne change pas.
    expect((await getWeek()).slots).toHaveLength(1)
  })

  it('adds a breakfast by hand, then finds it again in « Récents »', async () => {
    const user = userEvent.setup()
    renderDay()
    await user.click(screen.getByRole('button', { name: 'Ajouter : Petit-déj' }))
    await user.click(screen.getByRole('button', { name: 'Saisir à la main' }))
    const add = screen.getByRole('button', { name: 'Ajouter' })
    await user.type(screen.getByLabelText('Nom'), 'Café au lait')
    expect(add).toBeDisabled()
    await user.type(screen.getByLabelText('Calories (kcal)'), '320')
    await user.click(add)
    const breakfast = screen.getByRole('region', { name: 'Petit-déj' })
    expect(await within(breakfast).findByText('≈ 320 kcal')).toBeInTheDocument()
    expect(total()).toBe('≈ 320 kcal')

    await user.click(screen.getByRole('button', { name: 'Ajouter : En-cas' }))
    await user.click(screen.getByRole('button', { name: 'Saisir à la main' }))
    const recents = screen.getByRole('region', { name: 'Récents' })
    await user.click(within(recents).getByRole('button', { name: /Café au lait/ }))
    expect(screen.getByLabelText('Nom')).toHaveValue('Café au lait')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue('320')
  })

  it('edits and deletes a hand entry; a planned meal cannot be deleted', async () => {
    const user = userEvent.setup()
    await addManualEntry({ date: '2026-12-08', moment: 'en-cas', name: 'Pomme', values: { kcal: 80, protein: 0, carbs: 20, fat: 0 } })
    await planRecipe({ date: '2026-12-08', meal: 'soir', recipeId: 'gratin', servings: 4 })
    renderDay()
    await screen.findByText('Gratin')
    expect(screen.queryByRole('button', { name: 'Retirer Gratin' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Pomme' }))
    await user.clear(screen.getByLabelText('Calories (kcal)'))
    await user.type(screen.getByLabelText('Calories (kcal)'), '95')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('95 kcal')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Pomme' }))
    await user.click(screen.getByRole('button', { name: 'Supprimer' }))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Pomme' })).not.toBeInTheDocument())
  })

  it('adds a recipe from the picker without changing the planning', async () => {
    const user = userEvent.setup()
    renderDay()
    await user.click(screen.getByRole('button', { name: 'Ajouter : En-cas' }))
    await user.click(screen.getByRole('button', { name: 'Une recette' }))
    const picker = screen.getByRole('dialog', { name: 'Choisir des recettes pour mardi 8 en-cas' })
    await user.click(await within(picker).findByRole('button', { name: 'Gratin' }))
    await user.click(within(picker).getByRole('button', { name: 'Terminé' }))
    const snack = screen.getByRole('region', { name: 'En-cas' })
    expect(await within(snack).findByText('Gratin')).toBeInTheDocument()
    expect((await getTracking()).entries).toMatchObject([{ moment: 'en-cas', recipeId: 'gratin', portions: 1 }])
    expect((await getWeek()).slots).toEqual([])
    await user.click(within(snack).getByRole('button', { name: 'Retirer Gratin' }))
    await vi.waitFor(() => expect(within(snack).queryByText('Gratin')).not.toBeInTheDocument())
  })

  it('moves from day to day and marks a future day as planned', async () => {
    renderDay('2026-12-09')
    expect(screen.getByRole('link', { name: 'Jour précédent' })).toHaveAttribute('href', '/journee/2026-12-08')
    expect(screen.getByRole('link', { name: 'Jour suivant' })).toHaveAttribute('href', '/journee/2026-12-10')
    expect(total()).toBe('0 kcal prévu')
  })


  describe('a food from the table', () => {
    async function addFood(user: ReturnType<typeof userEvent.setup>, moment: string, quantity: string) {
      await user.click(screen.getByRole('button', { name: `Ajouter : ${moment}` }))
      await user.click(screen.getByRole('button', { name: 'Un aliment' }))
      await user.type(await screen.findByLabelText('Chercher un aliment'), 'Test')
      await user.click(await screen.findByRole('option', { name: /^Test/ }))
      const qty = screen.getByLabelText('Quantité')
      await user.clear(qty)
      await user.type(qty, quantity)
    }

    it('adds 50 g of a food with computed values', async () => {
      const user = userEvent.setup()
      renderDay()
      await addFood(user, 'Soir', '50')
      expect(screen.getByRole('status')).toHaveTextContent('50 kcal · P 5 g')
      await user.click(screen.getByRole('button', { name: 'Ajouter' }))
      const soir = screen.getByRole('region', { name: 'Soir' })
      expect(await within(soir).findByRole('button', { name: 'Test · 50 g' })).toBeInTheDocument()
      expect(within(soir).getByText('50 kcal')).toBeInTheDocument()
      expect((await getTracking()).entries[0]).toMatchObject({ food: { code: 'f', quantity: 50, unit: 'g' }, perPortion: { kcal: 50 } })
    })

    it('keeps « Ajouter » disabled for pieces without a weight', async () => {
      const user = userEvent.setup()
      renderDay()
      await addFood(user, 'Soir', '2')
      await user.selectOptions(screen.getByLabelText('Unité'), 'pièce')
      expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled()
      await user.type(screen.getByLabelText('Poids d’une pièce (g)'), '25')
      expect(screen.getByRole('button', { name: 'Ajouter' })).toBeEnabled()
    })

    it('opens the hand entry with the typed name when the food is not in the table', async () => {
      const user = userEvent.setup()
      renderDay()
      await user.click(screen.getByRole('button', { name: 'Ajouter : Soir' }))
      await user.click(screen.getByRole('button', { name: 'Un aliment' }))
      await user.type(await screen.findByLabelText('Chercher un aliment'), 'Sauce magique')
      await user.click(screen.getByRole('option', { name: 'Pas dans la liste ? Saisir « Sauce magique » à la main' }))
      expect(screen.getByLabelText('Nom')).toHaveValue('Sauce magique')
    })

    it('offers recent foods and edits a food line', async () => {
      const user = userEvent.setup()
      renderDay()
      await addFood(user, 'Soir', '50')
      await user.click(screen.getByRole('button', { name: 'Ajouter' }))
      await user.click(await screen.findByRole('button', { name: 'Test · 50 g' }))
      const qty = screen.getByLabelText('Quantité')
      await user.clear(qty)
      await user.type(qty, '80')
      await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
      expect(await screen.findByRole('button', { name: 'Test · 80 g' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Ajouter : En-cas' }))
      await user.click(screen.getByRole('button', { name: 'Un aliment' }))
      const recents = screen.getByRole('region', { name: 'Récents' })
      await user.click(within(recents).getByRole('button', { name: /Test · 80 g/ }))
      await user.click(screen.getByRole('button', { name: 'Ajouter' }))
      expect(await within(screen.getByRole('region', { name: 'En-cas' })).findByRole('button', { name: 'Test · 80 g' })).toBeInTheDocument()
    })
  })

  describe('a meal changed for this day', () => {
    it('changes the ingredients of a planned meal without touching the recipe, then goes back', async () => {
      const user = userEvent.setup()
      await planRecipe({ date: '2026-12-08', meal: 'soir', recipeId: 'gratin', servings: 4 })
      renderDay()
      const soir = screen.getByRole('region', { name: 'Soir' })
      await user.click(await within(soir).findByRole('button', { name: 'Gratin' }))
      await user.click(screen.getByRole('button', { name: 'Modifier les ingrédients' }))
      const qty = screen.getByLabelText('Quantité')
      await user.clear(qty)
      await user.type(qty, '500')
      expect(screen.getByRole('status')).toHaveTextContent('250 kcal la part')
      await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
      expect(await within(soir).findByText('modifié')).toBeInTheDocument()
      expect(within(soir).getByText('250 kcal')).toBeInTheDocument()
      expect(await db.recipes.get('gratin')).toEqual(GRATIN)

      await user.click(within(soir).getByRole('button', { name: 'Gratin' }))
      await user.click(screen.getByRole('button', { name: 'Revenir à la recette' }))
      expect(await within(soir).findByText('500 kcal')).toBeInTheDocument()
      expect(within(soir).queryByText('modifié')).toBeNull()
    })

    it('changes a recipe added by hand in the day', async () => {
      const user = userEvent.setup()
      await addRecipeEntry({ date: '2026-12-08', moment: 'midi', recipeId: 'gratin', name: 'Gratin' })
      renderDay()
      const midi = screen.getByRole('region', { name: 'Midi' })
      await user.click(await within(midi).findByRole('button', { name: 'Gratin' }))
      await user.click(screen.getByRole('button', { name: 'Modifier les ingrédients' }))
      await user.click(screen.getByRole('button', { name: 'Retirer Test' }))
      await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
      expect(await within(midi).findByText('modifié')).toBeInTheDocument()
      expect((await getTracking()).entries[0]).toMatchObject({ ingredients: [], baseServings: 2 })
    })
  })
  it('explains a date that does not exist', () => {
    renderDay('2026-02-30')
    expect(screen.getByText('Cette date n’existe pas.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à la semaine' })).toHaveAttribute('href', '/semaine')
  })
})
