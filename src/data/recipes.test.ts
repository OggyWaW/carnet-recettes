import { CURRY } from '../domain/__fixtures__/curry'
import { db } from './db'
import { createEmptyRecipe, deleteRecipe, getRecipe, listRecipes, saveRecipe, setRecipeStatus } from './recipes'

const draft = (id: string, name: string) => {
  const { createdAt: _c, updatedAt: _u, ...rest } = { ...CURRY, id, name }
  return rest
}

describe('recipes store', () => {
  beforeEach(async () => {
    await db.recipes.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-07T10:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('saves then lists a recipe with timestamps', async () => {
    const saved = await saveRecipe(draft('a', 'Curry'))
    expect(saved.createdAt).toBe('2026-12-07T10:00:00.000Z')
    expect(saved.updatedAt).toBe('2026-12-07T10:00:00.000Z')
    expect(await listRecipes()).toHaveLength(1)
  })

  it('lists recipes sorted by name, French order', async () => {
    await saveRecipe(draft('b', 'Velouté de butternut'))
    await saveRecipe(draft('a', 'Épinards à la crème'))
    await saveRecipe(draft('c', 'Cookies'))
    expect((await listRecipes()).map((r) => r.name)).toEqual(['Cookies', 'Épinards à la crème', 'Velouté de butternut'])
  })

  it('keeps createdAt and moves updatedAt forward on update', async () => {
    const first = await saveRecipe(draft('a', 'Curry'))
    vi.setSystemTime(new Date('2026-12-08T10:00:00.000Z'))
    const second = await saveRecipe({ ...first, name: 'Curry express' })
    expect(second.createdAt).toBe(first.createdAt)
    expect(second.updatedAt > first.updatedAt).toBe(true)
    expect((await getRecipe('a'))?.name).toBe('Curry express')
  })

  it('moves updatedAt forward even if the clock did not move', async () => {
    const first = await saveRecipe(draft('a', 'Curry'))
    const second = await saveRecipe({ ...first, name: 'Curry 2' })
    expect(second.updatedAt > first.updatedAt).toBe(true)
  })

  it('deletes as a tombstone kept for sync', async () => {
    await saveRecipe(draft('a', 'Curry'))
    vi.setSystemTime(new Date('2026-12-08T10:00:00.000Z'))
    await deleteRecipe('a')
    expect(await listRecipes()).toEqual([])
    const tomb = await getRecipe('a')
    expect(tomb?.deletedAt).toBe('2026-12-08T10:00:00.000Z')
    expect(tomb?.updatedAt).toBe('2026-12-08T10:00:00.000Z')
  })

  it('ignores deleting an unknown recipe', async () => {
    await expect(deleteRecipe('nope')).resolves.toBeUndefined()
  })

  it('creates an empty draft with defaults', () => {
    const r = createEmptyRecipe()
    expect(r.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(r).toMatchObject({ name: '', status: 'a-tester', servings: 4, ingredients: [], steps: [], tags: [] })
  })

  it('creates an empty recipe in the given space', () => {
    expect(createEmptyRecipe('approuvee').status).toBe('approuvee')
    expect(createEmptyRecipe().status).toBe('a-tester')
  })

  it('moves a recipe between spaces with a newer timestamp', async () => {
    await saveRecipe({ ...draft('a', 'Curry'), status: 'a-tester' })
    vi.setSystemTime(new Date('2026-12-07T10:01:00.000Z'))
    await setRecipeStatus('a', 'approuvee')
    const moved = await getRecipe('a')
    expect(moved?.status).toBe('approuvee')
    expect(moved?.updatedAt).toBe('2026-12-07T10:01:00.000Z')
  })

  it('ignores moving an unknown recipe', async () => {
    await expect(setRecipeStatus('nope', 'approuvee')).resolves.toBeUndefined()
    expect(await getRecipe('nope')).toBeUndefined()
  })

  it('keeps sourceUrl when saving', async () => {
    await saveRecipe({ ...draft('a', 'Curry'), sourceUrl: 'https://exemple.fr/curry' })
    expect((await getRecipe('a'))?.sourceUrl).toBe('https://exemple.fr/curry')
  })
})
