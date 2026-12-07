import { CURRY } from '../domain/__fixtures__/curry'
import type { Recipe } from '../domain/types'
import { db } from './db'
import { itemKey } from '../domain/shopping'
import { addToShopping, getShopping, toggleShoppingItem } from './shopping'
import { changeServings, getWeek, planRecipe, sendWeekToShopping, unplan } from './week'

const SOUPE: Recipe = { ...CURRY, id: 'soupe', name: 'Soupe' }

const servingsOf = async (id: string) => (await getShopping()).entries.find((e) => e.recipeId === id && !e.deletedAt)?.servings

describe('week storage', () => {
  // Date figée : l'élagage des créneaux anciens dépend du jour.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12))
  })
  afterEach(() => vi.useRealTimers())

  beforeEach(async () => {
    await db.recipes.clear()
    await db.meta.clear()
    await db.recipes.bulkPut([CURRY, SOUPE])
  })

  it('plans and unplans a recipe', async () => {
    await planRecipe({ date: '2026-12-08', meal: 'soir', recipeId: 'curry', servings: 4 })
    const [slot] = (await getWeek()).slots
    expect(slot).toMatchObject({ date: '2026-12-08', meal: 'soir', recipeId: 'curry', servings: 4 })
    await unplan(slot.id)
    expect((await getWeek()).slots[0].deletedAt).toBeDefined()
  })

  it('gives the id of a new slot and changes its servings', async () => {
    const id = await planRecipe({ date: '2026-12-09', meal: 'soir', recipeId: 'curry', servings: 4 })
    expect((await getWeek()).slots[0].id).toBe(id)
    await changeServings(id, 3)
    expect((await getWeek()).slots[0].servings).toBe(3)
  })

  it('sends the coming days of the week to Courses, servings added up and replacing', async () => {
    await planRecipe({ date: '2026-12-07', meal: 'soir', recipeId: 'curry', servings: 8 }) // passé : ignoré
    await planRecipe({ date: '2026-12-08', meal: 'midi', recipeId: 'curry', servings: 2 })
    await planRecipe({ date: '2026-12-10', meal: 'soir', recipeId: 'curry', servings: 4 })
    await addToShopping(CURRY, 3)
    await addToShopping(SOUPE, 5)

    expect(await sendWeekToShopping('2026-12-07', '2026-12-08')).toBe(1)
    expect(await servingsOf('curry')).toBe(6)
    expect(await servingsOf('soupe')).toBe(5)

    // Deux envois de la même semaine ne doublent rien.
    expect(await sendWeekToShopping('2026-12-07', '2026-12-08')).toBe(1)
    expect(await servingsOf('curry')).toBe(6)
  })

  it('keeps the ticks of recipes whose servings did not change when sending again', async () => {
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'curry', servings: 2 })
    await sendWeekToShopping('2026-12-07', '2026-12-08')
    // Un article que seul le curry demande (la soupe partage les ingrédients du curry : on la vide).
    await db.recipes.put({ ...SOUPE, ingredients: [] })
    const bought = itemKey(CURRY.ingredients[0])
    await toggleShoppingItem(bought, true)
    await planRecipe({ date: '2026-12-10', meal: 'midi', recipeId: 'soupe', servings: 2 })
    expect(await sendWeekToShopping('2026-12-07', '2026-12-08')).toBe(2)
    const ticked = (await getShopping()).checked.filter((c) => c.done).map((c) => c.key)
    expect(ticked).toEqual([bought])

    // Plus de parts : il faut en racheter, l'article redevient à acheter.
    await planRecipe({ date: '2026-12-11', meal: 'soir', recipeId: 'curry', servings: 2 })
    await sendWeekToShopping('2026-12-07', '2026-12-08')
    expect((await getShopping()).checked.filter((c) => c.done)).toEqual([])
  })

  it('sends nothing for a deleted recipe or an empty week', async () => {
    await planRecipe({ date: '2026-12-09', meal: 'midi', recipeId: 'soupe', servings: 2 })
    await db.recipes.put({ ...SOUPE, deletedAt: '2026-12-08T10:00:00.000Z' })
    expect(await sendWeekToShopping('2026-12-07', '2026-12-08')).toBe(0)
    expect((await getShopping()).entries).toEqual([])
  })
})
