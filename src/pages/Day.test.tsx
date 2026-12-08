import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import type { Recipe } from '../domain/types'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { addManualEntry, getTracking } from '../data/tracking'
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

  it('explains a date that does not exist', () => {
    renderDay('2026-02-30')
    expect(screen.getByText('Cette date n’existe pas.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à la semaine' })).toHaveAttribute('href', '/semaine')
  })
})
