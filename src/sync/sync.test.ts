import { CURRY } from '../domain/__fixtures__/curry'
import { db } from '../data/db'
import { getShopping } from '../data/shopping'
import { AuthRequiredError } from './graph'
import { syncNow, type RemoteData } from './sync'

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
