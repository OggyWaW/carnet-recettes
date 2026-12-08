import { CURRY } from '../domain/__fixtures__/curry'
import { db } from '../data/db'
import { getShopping } from '../data/shopping'
import { getWeek } from '../data/week'
import { loadFoods } from '../data/foods'
import { getTracking } from '../data/tracking'
import { FOOD_MAP } from '../domain/__fixtures__/foods'
import { COPY_STAMP } from '../domain/tracking'
import type { PlannedSlot } from '../domain/week'
import { AuthRequiredError } from './graph'
import { replaceRemoteTracking, syncNow, type RemoteData, type RemoteTracking, type RemoteWeek } from './sync'

vi.mock('../data/foods', () => ({ loadFoods: vi.fn().mockRejectedValue(new Error('pas de table')) }))

const ROOT = 'https://graph.microsoft.com/v1.0/me/drive/special/approot'
const DOWNLOAD = 'https://download.example/'
const NOW = Date.parse('2026-12-07T12:00:00.000Z')
const OLD = '2026-12-05T12:00:00.000Z'
const RECENT = '2026-12-07T11:00:00.000Z'

interface FakeFile {
  body: string | Blob
  eTag: string
  modified: string
}

/** Faux OneDrive : dossier d'application en mémoire, réponses au format Graph. */
function fakeGraph() {
  const files = new Map<string, FakeFile>()
  const calls: { method: string; url: string; headers: Record<string, string> }[] = []
  let version = 0
  const putQueue: number[] = []
  const fetch = vi.fn(async (input: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const headers = (init.headers ?? {}) as Record<string, string>
    calls.push({ method, url: input, headers })
    if (input.startsWith(DOWNLOAD)) {
      const file = files.get(decodeURIComponent(input.slice(DOWNLOAD.length)))!
      return new Response(file.body)
    }
    const path = decodeURIComponent(input.slice(ROOT.length + 2).split('?')[0])
    if (path === 'photos:/children') {
      const value = [...files.entries()]
        .filter(([name]) => name.startsWith('photos/'))
        .map(([name, f]) => ({ name: name.slice('photos/'.length), lastModifiedDateTime: f.modified }))
      return Response.json({ value })
    }
    if (method === 'PUT') {
      const forced = putQueue.shift()
      if (forced) return new Response(null, { status: forced })
      const name = path.replace(/:\/content$/, '')
      const existing = files.get(name)
      if (existing && headers['If-None-Match'] === '*') return new Response(null, { status: 412 })
      if (headers['If-Match'] && headers['If-Match'] !== existing?.eTag) return new Response(null, { status: 412 })
      files.set(name, { body: init.body as string | Blob, eTag: `"v${++version}"`, modified: new Date(NOW).toISOString() })
      return Response.json({ name })
    }
    const file = files.get(path)
    if (method === 'DELETE') {
      files.delete(path)
      return new Response(null, { status: file ? 204 : 404 })
    }
    if (!file) return Response.json({ error: { code: 'itemNotFound' } }, { status: 404 })
    return Response.json({ eTag: file.eTag, '@microsoft.graph.downloadUrl': DOWNLOAD + encodeURIComponent(path) })
  })
  return {
    files,
    calls,
    fetch,
    /** Statuts imposés aux prochains PUT (ex. 412). */
    failNextPuts: (...statuses: number[]) => putQueue.push(...statuses),
    remote: (): RemoteData => JSON.parse(files.get('carnet.json')!.body as string),
    setRemote: (data: RemoteData) =>
      files.set('carnet.json', { body: JSON.stringify(data), eTag: `"v${++version}"`, modified: RECENT }),
  }
}

const token = async () => 'jeton'
const at = (h: number) => `2026-12-07T${String(h).padStart(2, '0')}:00:00.000Z`

describe('syncNow', () => {
  let graph: ReturnType<typeof fakeGraph>

  beforeEach(async () => {
    await db.recipes.clear()
    await db.photos.clear()
    await db.meta.clear()
    graph = fakeGraph()
    vi.stubGlobal('fetch', graph.fetch)
  })

  afterEach(() => vi.unstubAllGlobals())

  it('reports offline and keeps local data when the network fails', async () => {
    await db.recipes.put(CURRY)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    expect(await syncNow(token, NOW)).toBe('offline')
    expect(await db.recipes.get('curry')).toEqual(CURRY)
  })

  it('asks to sign in again on 401 or when no token can be had silently', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    expect(await syncNow(token, NOW)).toBe('auth-required')
    const noToken = () => Promise.reject(new AuthRequiredError())
    expect(await syncNow(noToken, NOW)).toBe('auth-required')
  })

  it('creates the file without overwriting when OneDrive has none', async () => {
    await db.recipes.put(CURRY)
    expect(await syncNow(token, NOW)).toBe('ok')
    const put = graph.calls.find((c) => c.method === 'PUT' && c.url.includes('carnet.json'))!
    expect(put.headers['If-None-Match']).toBe('*')
    expect(graph.remote().recipes).toEqual([CURRY])
  })

  it('merges both ways: newest version of each recipe wins', async () => {
    const localOnly = { ...CURRY, id: 'local', updatedAt: at(9) }
    await db.recipes.bulkPut([{ ...CURRY, name: 'local', updatedAt: at(9) }, localOnly])
    graph.setRemote({
      version: 1,
      recipes: [{ ...CURRY, name: 'distant', updatedAt: at(10) }, { ...CURRY, id: 'gone', updatedAt: at(10), deletedAt: at(10) }],
      shopping: { entries: [{ recipeId: 'curry', servings: 6, updatedAt: at(10) }], checked: [] },
    })
    expect(await syncNow(token, NOW)).toBe('ok')
    expect((await db.recipes.get('curry'))?.name).toBe('distant')
    expect((await db.recipes.get('gone'))?.deletedAt).toBe(at(10))
    expect((await getShopping()).entries).toEqual([{ recipeId: 'curry', servings: 6, updatedAt: at(10) }])
    const put = graph.calls.find((c) => c.method === 'PUT' && c.url.includes('carnet.json'))!
    expect(put.headers['If-Match']).toBeDefined()
    expect(graph.remote().recipes.map((r) => r.id).sort()).toEqual(['curry', 'gone', 'local'])
  })

  it('retries once when the file changed meanwhile', async () => {
    graph.setRemote({ version: 1, recipes: [], shopping: { entries: [], checked: [] } })
    graph.failNextPuts(412)
    expect(await syncNow(token, NOW)).toBe('ok')
    expect(graph.calls.filter((c) => c.method === 'PUT' && c.url.includes('carnet.json'))).toHaveLength(2)

    graph.failNextPuts(412, 412)
    expect(await syncNow(token, NOW)).toBe('conflict-retry')
  })

  describe('semaine.json', () => {
    const slot = (id: string, date: string, h: number): PlannedSlot => ({
      id, date, meal: 'soir', recipeId: 'curry', servings: 4, updatedAt: at(h),
    })
    const remoteWeek = (): RemoteWeek => JSON.parse(graph.files.get('semaine.json')!.body as string)
    const setRemoteWeek = (data: RemoteWeek) =>
      graph.files.set('semaine.json', { body: JSON.stringify(data), eTag: '"w1"', modified: RECENT })

    it('creates the file without overwriting, apart from carnet.json', async () => {
      await db.meta.put({ key: 'semaine', value: { slots: [slot('a', '2026-12-08', 9)] } })
      expect(await syncNow(token, NOW)).toBe('ok')
      const put = graph.calls.find((c) => c.method === 'PUT' && c.url.includes('semaine.json'))!
      expect(put.headers['If-None-Match']).toBe('*')
      expect(remoteWeek()).toEqual({ version: 1, slots: [slot('a', '2026-12-08', 9)] })
      expect(Object.keys(graph.remote()).sort()).toEqual(['recipes', 'shopping', 'version'])
    })

    it('merges both ways and forgets slots older than 21 days', async () => {
      await db.meta.put({ key: 'semaine', value: { slots: [slot('local', '2026-12-08', 9)] } })
      setRemoteWeek({ version: 1, slots: [slot('distant', '2026-12-09', 9), slot('vieux', '2026-11-10', 9)] })
      expect(await syncNow(token, NOW)).toBe('ok')
      expect((await getWeek()).slots.map((s) => s.id).sort()).toEqual(['distant', 'local'])
      expect(remoteWeek().slots.map((s) => s.id).sort()).toEqual(['distant', 'local'])
      const put = graph.calls.find((c) => c.method === 'PUT' && c.url.includes('semaine.json'))!
      expect(put.headers['If-Match']).toBe('"w1"')
    })

    it.each(['{"version":1}', 'pas du json'])('reads a file without slots or corrupt (%s) as empty', async (body) => {
      graph.files.set('semaine.json', { body, eTag: '"w1"', modified: RECENT })
      expect(await syncNow(token, NOW)).toBe('ok')
      expect(remoteWeek()).toEqual({ version: 1, slots: [] })
    })

    it('keeps carnet.json and sends photos even when semaine.json keeps changing', async () => {
      await db.recipes.put({ ...CURRY, photoId: 'p1' })
      await db.photos.put({ id: 'p1', blob: new Blob(['x']), synced: false })
      graph.failNextPuts(0, 412, 412)
      expect(await syncNow(token, NOW)).toBe('conflict-retry')
      expect(graph.remote().recipes.map((r) => r.id)).toEqual(['curry'])
      expect(graph.files.has('photos/p1.jpg')).toBe(true)
    })

    it('retries once when semaine.json changed meanwhile', async () => {
      graph.failNextPuts(0, 412)
      expect(await syncNow(token, NOW)).toBe('ok')
      expect(graph.calls.filter((c) => c.method === 'PUT' && c.url.includes('semaine.json'))).toHaveLength(2)
    })
  })


  describe('suivi.json', () => {
    const remoteTracking = (): RemoteTracking => JSON.parse(graph.files.get('suivi.json')!.body as string)
    const weight = { id: '2026-12-07', date: '2026-12-07', kg: 78.4, updatedAt: at(8) }
    const puts = (file: string) => graph.calls.filter((c) => c.method === 'PUT' && c.url.includes(file))

    beforeEach(() => vi.mocked(loadFoods).mockResolvedValue(FOOD_MAP))

    it('creates the file without overwriting, with version 1', async () => {
      await db.meta.put({ key: 'suivi', value: { weights: [weight], entries: [] } })
      expect(await syncNow(token, NOW)).toBe('ok')
      expect(puts('suivi.json')[0].headers['If-None-Match']).toBe('*')
      expect(remoteTracking()).toEqual({ version: 1, weights: [weight], entries: [] })
    })

    it.each(['pas du json', 'null', '{"entries":3,"weights":[]}', '{"version":2,"entries":[],"weights":[]}'])(
      'never overwrites an unreadable file (%s) and still syncs the rest',
      async (body) => {
        await db.recipes.put(CURRY)
        await db.meta.put({ key: 'suivi', value: { weights: [weight], entries: [] } })
        graph.files.set('suivi.json', { body, eTag: '"s1"', modified: RECENT })
        expect(await syncNow(token, NOW)).toBe('tracking-unreadable')
        expect(puts('suivi.json')).toHaveLength(0)
        expect(graph.files.get('suivi.json')!.body).toBe(body)
        expect(puts('carnet.json')).toHaveLength(1)
        expect(puts('semaine.json')).toHaveLength(1)
        expect((await getTracking()).weights).toEqual([weight])
        expect(await db.meta.get('lastSync')).toBeUndefined()
      },
    )

    it('copies the past planned meals into the journal after merging', async () => {
      await db.recipes.put(CURRY)
      graph.files.set('semaine.json', {
        body: JSON.stringify({ version: 1, slots: [{ id: 'hier', date: '2026-12-06', meal: 'soir', recipeId: 'curry', servings: 4, updatedAt: at(8) }] }),
        eTag: '"w1"',
        modified: RECENT,
      })
      expect(await syncNow(token, NOW)).toBe('ok')
      expect(remoteTracking().entries).toMatchObject([{ id: 'slot:hier', date: '2026-12-06', portions: 1, updatedAt: COPY_STAMP }])
    })

    it('keeps a part changed on another phone over this phone’s copy', async () => {
      await db.recipes.put(CURRY)
      await db.meta.put({ key: 'semaine', value: { slots: [{ id: 'hier', date: '2026-12-06', meal: 'soir', recipeId: 'curry', servings: 4, updatedAt: at(8) }] } })
      graph.files.set('suivi.json', {
        body: JSON.stringify({
          version: 1,
          weights: [],
          entries: [{ id: 'slot:hier', slotId: 'hier', recipeId: 'curry', date: '2026-12-06', moment: 'soir', name: 'Curry', portions: 0.5, updatedAt: at(9) }],
        }),
        eTag: '"s1"',
        modified: RECENT,
      })
      expect(await syncNow(token, NOW)).toBe('ok')
      const entries = (await getTracking()).entries
      expect(entries).toHaveLength(1)
      expect(entries[0].portions).toBe(0.5)
    })

    it('replaces the remote file with this device’s data on request', async () => {
      await db.meta.put({ key: 'suivi', value: { weights: [weight], entries: [] } })
      graph.files.set('suivi.json', { body: 'pas du json', eTag: '"s1"', modified: RECENT })
      await replaceRemoteTracking(token)
      expect(puts('suivi.json')[0].headers['If-Match']).toBeUndefined()
      expect(remoteTracking()).toEqual({ version: 1, weights: [weight], entries: [] })
    })
  })

  it('uploads new photos, downloads missing ones', async () => {
    await db.recipes.bulkPut([
      { ...CURRY, photoId: 'p-local' },
      { ...CURRY, id: 'autre', photoId: 'p-distant' },
    ])
    await db.photos.put({ id: 'p-local', blob: new Blob(['jpeg local']), synced: false })
    graph.files.set('photos/p-distant.jpg', { body: 'jpeg distant', eTag: '"p"', modified: OLD })

    expect(await syncNow(token, NOW)).toBe('ok')
    expect(graph.files.has('photos/p-local.jpg')).toBe(true)
    expect((await db.photos.get('p-local'))?.synced).toBe(true)
    // fake-indexeddb ne restitue pas un Blob complet : on vérifie l'enregistrement et le téléchargement.
    expect((await db.photos.get('p-distant'))?.synced).toBe(true)
    expect(graph.calls.some((c) => c.url === DOWNLOAD + encodeURIComponent('photos/p-distant.jpg'))).toBe(true)
  })

  it('deletes the photo of a deleted recipe, once it is old enough', async () => {
    await db.recipes.put({ ...CURRY, photoId: 'p-old', deletedAt: at(10), updatedAt: at(10) })
    await db.photos.put({ id: 'p-old', blob: new Blob(['x']), synced: true })
    graph.files.set('photos/p-old.jpg', { body: 'x', eTag: '"a"', modified: OLD })
    // Envoyée à l'instant par un autre appareil dont la recette n'est pas encore là : gardée.
    graph.files.set('photos/p-new.jpg', { body: 'y', eTag: '"b"', modified: RECENT })

    expect(await syncNow(token, NOW)).toBe('ok')
    expect(graph.calls.some((c) => c.method === 'DELETE' && c.url.endsWith('photos/p-old.jpg'))).toBe(true)
    expect(graph.files.has('photos/p-new.jpg')).toBe(true)
    expect(await db.photos.get('p-old')).toBeUndefined()
  })
})
