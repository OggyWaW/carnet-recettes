import { loadFoods, resetFoodsCache } from './foods'

describe('loadFoods', () => {
  afterEach(() => {
    resetFoodsCache()
    vi.unstubAllGlobals()
  })

  it('fetches ciqual.json once and maps rows by code', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [['22000', 'Ail, cru', 'légumes', 131, 6, 24.3, 0.5]],
    })
    vi.stubGlobal('fetch', fetchMock)

    const foods = await loadFoods()
    await loadFoods()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toMatch(/ciqual\.json$/)
    expect(foods.get('22000')).toEqual({
      code: '22000', name: 'Ail, cru', group: 'légumes', kcal: 131, protein: 6, carbs: 24.3, fat: 0.5,
    })
  })

  it('rejects and allows a retry when the file is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce({ ok: true, json: async () => [] }))
    await expect(loadFoods()).rejects.toThrow('Table des aliments indisponible (404)')
    await expect(loadFoods()).resolves.toBeInstanceOf(Map)
  })
})
