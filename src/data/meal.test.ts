import { CURRY } from '../domain/__fixtures__/curry'
import { FOODS } from '../domain/__fixtures__/foods'
import { db } from './db'
import { resetFoodsCache } from './foods'
import { saveMealChange } from './meal'
import { getShopping } from './shopping'
import { getWeek, planRecipe, sendWeekToShopping } from './week'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])
const NO_COCO = { ingredients: CURRY.ingredients.filter((l) => l.label !== 'Lait de coco'), baseServings: CURRY.servings }

describe('saveMealChange', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12))
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
    await db.recipes.clear()
    await db.meta.clear()
    await db.recipes.put(CURRY)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('stores the change on the slot and never touches the recipe', async () => {
    const id = await planRecipe({ date: '2026-12-10', meal: 'soir', recipeId: 'curry', servings: 4 })
    await saveMealChange({ slotId: id }, NO_COCO, '2026-12-08')
    expect((await getWeek()).slots[0]).toMatchObject(NO_COCO)
    expect(await db.recipes.get('curry')).toEqual(CURRY)
  })

  it('sends a modified meal to Courses apart from the other meals of its recipe', async () => {
    const first = await planRecipe({ date: '2026-12-09', meal: 'soir', recipeId: 'curry', servings: 4 })
    const id = await planRecipe({ date: '2026-12-10', meal: 'soir', recipeId: 'curry', servings: 2 })
    await saveMealChange({ slotId: id }, NO_COCO, '2026-12-08')
    // Un repas modifié reste la même recette : une seule recette envoyée.
    expect(await sendWeekToShopping('2026-12-07', '2026-12-08')).toBe(1)
    const live = (await getShopping()).entries.filter((e) => !e.deletedAt)
    expect(live.map((e) => [e.slotId ?? e.recipeId, e.servings])).toEqual([
      ['curry', 4],
      [id, 2],
    ])
    // Les parts de la recette disent de quels repas elles viennent : seuls ceux-là pourront en sortir.
    expect(live[0].slotIds).toEqual([first])
  })
})
