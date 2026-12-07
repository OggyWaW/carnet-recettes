import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOODS } from '../domain/__fixtures__/foods'
import { db } from '../data/db'
import { resetFoodsCache } from '../data/foods'
import { claudeMessage } from '../domain/fridge'
import type { Recipe } from '../domain/types'
import { Fridge } from './Fridge'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])

const SAUCE: Recipe = {
  ...CURRY,
  id: 'sauce',
  name: 'Sauce tomate',
  status: 'a-tester',
  ingredients: [{ id: 's1', label: 'Tomates', quantity: 4, unit: 'piece' }],
}

function Address() {
  const { search } = useLocation()
  return <output data-testid="address">{search}</output>
}

function renderAt(path = '/frigo') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/frigo"
          element={
            <>
              <Fridge />
              <Address />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

const section = (name: string) => screen.getByRole('region', { name })
const findSection = (name: string) => screen.findByRole('region', { name })

describe('Fridge', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    await db.recipes.bulkPut([CURRY, SAUCE])
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('starts empty with an invitation', async () => {
    renderAt()
    expect(await screen.findByText('Choisis 1 à 5 aliments à utiliser.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Dans mes recettes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Demander des idées à Claude' })).not.toBeInTheDocument()
  })

  it('finds recipes in both spaces, Mes recettes first', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.type(await screen.findByRole('combobox', { name: 'Ajouter un aliment' }), 'tom')
    // Une de mes fiches écrit « Tomates » : c'est ce libellé qui est proposé, en premier.
    const [first] = await screen.findAllByRole('option')
    expect(first).toHaveTextContent(/^Tomates\s?dans tes recettes$/)
    await user.click(first)

    expect(screen.getByRole('button', { name: 'Retirer Tomates' })).toBeInTheDocument()
    const mine = section('Dans mes recettes')
    expect(within(mine).getByRole('link', { name: /Curry de pois chiches/ })).toHaveAttribute('href', '/recette/curry')
    expect(within(mine).getByText('Utilise : tomates (1 sur 1)')).toBeInTheDocument()
    expect(within(section('Dans le catalogue')).getByRole('link', { name: /Sauce tomate/ })).toBeInTheDocument()
    const regions = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))
    expect(regions).toEqual(['Dans mes recettes', 'Dans le catalogue'])
  })

  it('keeps the chosen foods in the address', async () => {
    const user = userEvent.setup()
    renderAt('/frigo?a=Tomate&a=Ail')
    expect(await screen.findByRole('button', { name: 'Retirer Ail' })).toBeInTheDocument()
    expect(await within(await findSection('Dans mes recettes')).findByText('Utilise : tomate, ail (2 sur 2)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retirer Ail' }))
    expect(screen.getByTestId('address')).toHaveTextContent('?a=Tomate')
  })

  it('offers quick picks from my recipes', async () => {
    const user = userEvent.setup()
    renderAt()
    const quick = await screen.findByRole('group', { name: 'Souvent dans tes recettes' })
    await user.click(await within(quick).findByRole('button', { name: 'Ajouter Ail' }))
    expect(screen.getByRole('button', { name: 'Retirer Ail' })).toBeInTheDocument()
    expect(within(quick).queryByRole('button', { name: 'Ajouter Ail' })).not.toBeInTheDocument()
  })

  it('limits the choice to 5 foods', async () => {
    renderAt('/frigo?a=Tomate&a=Ail&a=Oignon&a=Riz&a=Feta')
    expect(await screen.findByText('5 aliments au maximum.')).toBeInTheDocument()
    const input = screen.getByRole('combobox', { name: 'Ajouter un aliment' })
    expect(input).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByRole('group', { name: 'Souvent dans tes recettes' })).not.toBeInTheDocument()
  })

  it('keeps focus on the search after choosing the 5th food with Enter', async () => {
    const user = userEvent.setup()
    renderAt('/frigo?a=Ail&a=Oignon&a=Riz&a=Feta')
    const input = await screen.findByRole('combobox', { name: 'Ajouter un aliment' })
    await user.type(input, 'tom')
    await screen.findAllByRole('option')
    await user.keyboard('{Enter}')
    expect(await screen.findByText('5 aliments au maximum.')).toBeInTheDocument()
    expect(input).toHaveFocus()
    await user.type(input, 'cou')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('cleans the address: no empty value, no duplicate, 5 at most', async () => {
    renderAt('/frigo?a=Tomate&a=tomates&a=&a=Ail&a=Oignon&a=Riz&a=Feta&a=Curry')
    const chips = await screen.findByRole('list', { name: 'Aliments choisis' })
    expect(within(chips).getAllByRole('listitem').map((li) => li.firstChild?.textContent)).toEqual(['Tomate', 'Ail', 'Oignon', 'Riz', 'Feta'])
  })

  it('shows no empty result while the recipes load', async () => {
    renderAt('/frigo?a=Tomate')
    expect(screen.queryByText('Aucune recette avec ces aliments.')).not.toBeInTheDocument()
    expect(await within(await findSection('Dans mes recettes')).findByRole('link', { name: /Curry/ })).toBeInTheDocument()
  })

  it('says when a space has nothing', async () => {
    renderAt('/frigo?a=Feta')
    expect(await within(await findSection('Dans mes recettes')).findByText('Aucune recette avec ces aliments.')).toBeInTheDocument()
    expect(within(section('Dans le catalogue')).getByText('Aucune recette avec ces aliments.')).toBeInTheDocument()
  })

  it('copies a message for Claude', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    renderAt('/frigo?a=Courgette&a=Feta')
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await user.click(await screen.findByRole('button', { name: 'Demander des idées à Claude' }))
    expect(writeText).toHaveBeenCalledWith(claudeMessage(['Courgette', 'Feta']))
    expect(await screen.findByText('Message copié. Colle-le dans ta conversation avec Claude.')).toBeInTheDocument()
  })

  it('shows the message when copying fails', async () => {
    const user = userEvent.setup()
    renderAt('/frigo?a=Courgette')
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('refusé')) }, configurable: true })
    await user.click(await screen.findByRole('button', { name: 'Demander des idées à Claude' }))
    expect(await screen.findByText('Copie ce message :')).toBeInTheDocument()
    expect(screen.getByText(claudeMessage(['Courgette']))).toBeInTheDocument()
  })
})
