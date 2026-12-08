import { CURRY } from './__fixtures__/curry'
import { decodeShare, encodeShare, shareUrl } from './share'

/** Même emballage que le lien, sur un objet quelconque : pour fabriquer des liens d'une autre forme. */
async function pack(obj: unknown): Promise<string> {
  const stream = new Response(JSON.stringify(obj)).body!.pipeThrough(new CompressionStream('deflate-raw'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const webpBytes = () => new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 1, 2, 3])

describe('share link', () => {
  it('round-trips a recipe without its internal fields', async () => {
    const back = await decodeShare(await encodeShare({ ...CURRY, photoId: 'p', deletedAt: '2026-12-01T00:00:00.000Z' }))
    expect(back?.recipe).toEqual({ ...CURRY, id: 'partage', status: 'approuvee', createdAt: '', updatedAt: '' })
    expect(back?.recipe.photoId).toBeUndefined()
    expect(back?.recipe.deletedAt).toBeUndefined()
    expect(back?.photo).toBeUndefined()
  })

  it('round-trips the photo bytes and only uses link-safe characters', async () => {
    const data = await encodeShare(CURRY, new Blob([webpBytes()]))
    expect(data).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
    const back = await decodeShare(data)
    expect(back?.photo?.type).toBe('image/webp')
    expect(new Uint8Array(await back!.photo!.arrayBuffer())).toEqual(webpBytes())
  })

  it('reads a non-WebP photo as JPEG', async () => {
    const back = await decodeShare(await encodeShare(CURRY, new Blob([new Uint8Array([255, 216, 255, 0])])))
    expect(back?.photo?.type).toBe('image/jpeg')
  })

  it('returns null for a cut, garbled or foreign link', async () => {
    const data = await encodeShare(CURRY)
    expect(await decodeShare(data.slice(0, Math.floor(data.length / 2)))).toBeNull()
    expect(await decodeShare('pas des données !')).toBeNull()
    expect(await decodeShare('abc')).toBeNull()
    expect(await decodeShare('')).toBeNull()
  })

  it('returns null when the link is cut inside or before its photo', async () => {
    const data = await encodeShare(CURRY, new Blob([new Uint8Array(3000).fill(7)]))
    const dot = data.indexOf('.')
    expect(await decodeShare(data.slice(0, data.length - 40))).toBeNull()
    expect(await decodeShare(data.slice(0, dot + 1))).toBeNull()
    expect(await decodeShare(data.slice(0, dot))).toBeNull()
  })

  it('returns null for another version or a wrong shape', async () => {
    expect(await decodeShare(await pack({ v: 2, r: CURRY }))).toBeNull()
    expect(await decodeShare(await pack({ v: 1, r: { ...CURRY, steps: undefined } }))).toBeNull()
    expect(await decodeShare(await pack({ v: 1, r: { ...CURRY, name: 3 } }))).toBeNull()
    expect(await decodeShare(await pack({ v: 1, r: { ...CURRY, steps: [{ id: 's', text: 4 }] } }))).toBeNull()
    expect(await decodeShare(await pack(null))).toBeNull()
    const badUnit = { ...CURRY.ingredients[0], unit: 'boisseau' }
    expect(await decodeShare(await pack({ v: 1, r: { ...CURRY, ingredients: [badUnit] } }))).toBeNull()
    expect(await decodeShare(await pack({ v: 1, r: { ...CURRY, steps: [{ id: 's', text: 'x', timerSec: '60' }] } }))).toBeNull()
  })

  it('keeps only the checked fields of a received recipe', async () => {
    const extra = { ...CURRY, photoId: 'chez-moi', deletedAt: 'hier', steps: [{ id: 's', text: 'x', autre: 1 }] }
    const back = await decodeShare(await pack({ v: 1, r: extra }))
    expect(back?.recipe.photoId).toBeUndefined()
    expect(back?.recipe.deletedAt).toBeUndefined()
    expect(back?.recipe.steps[0]).not.toHaveProperty('autre')
  })

  it('refuses a link that would unpack into far too much text', async () => {
    const bomb = await pack({ v: 1, r: { ...CURRY, remarks: 'a'.repeat(2_000_000) } })
    expect(bomb.length).toBeLessThan(50_000)
    expect(await decodeShare(bomb)).toBeNull()
  })

  it('builds the full link under the app base', () => {
    expect(shareUrl('abc')).toBe(`${location.origin}${import.meta.env.BASE_URL}#/partage/abc`)
  })
})
