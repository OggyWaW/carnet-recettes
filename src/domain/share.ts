import type { Recipe } from './types'

/**
 * Lien de partage : la recette (JSON compressé) et sa photo voyagent dans le lien lui-même,
 * après le « # » : aucun serveur ne les reçoit et la personne qui l'ouvre n'a besoin d'aucun compte.
 * Forme : `<recette>` ou `<recette>.<photo>`, chaque partie en base64 adaptée aux adresses.
 */

const VERSION = 1
const CHUNK = 0x8000

type Shared = Omit<Recipe, 'id' | 'status' | 'photoId' | 'createdAt' | 'updatedAt' | 'deletedAt'>

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  // Par morceaux : String.fromCharCode(...) sur 30 000 octets dépasse la pile de certains navigateurs.
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('caractères inattendus')
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

async function through(bytes: BodyInit, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  // Response plutôt que Blob.stream() : même résultat, et disponible partout (tests compris).
  return new Uint8Array(await new Response(new Response(bytes).body!.pipeThrough(stream)).arrayBuffer())
}

const isText = (v: unknown): v is string => typeof v === 'string'
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Vérifie la forme d'une recette reçue : un lien abîmé ou trafiqué ne doit pas faire planter la page. */
function isShared(r: unknown): r is Shared {
  if (!isObject(r)) return false
  const { name, servings, prepMin, cookMin, restMin, tags, equipment, ingredients, steps } = r
  return (
    isText(name) &&
    isNumber(servings) &&
    isNumber(prepMin) &&
    isNumber(cookMin) &&
    isNumber(restMin) &&
    Array.isArray(tags) &&
    tags.every(isText) &&
    Array.isArray(equipment) &&
    equipment.every(isText) &&
    Array.isArray(ingredients) &&
    ingredients.every((i) => isObject(i) && isText(i.id) && isText(i.label) && isNumber(i.quantity) && isText(i.unit)) &&
    Array.isArray(steps) &&
    steps.every((s) => isObject(s) && isText(s.id) && isText(s.text))
  )
}

/** Partie « données » du lien pour cette recette et sa photo (déjà réduite). */
export async function encodeShare(recipe: Recipe, photo?: Blob): Promise<string> {
  const { id: _id, status: _status, photoId: _photo, createdAt: _c, updatedAt: _u, deletedAt: _d, ...shared } = recipe
  const photoBytes = photo ? new Uint8Array(await photo.arrayBuffer()) : undefined
  // p : taille de la photo, pour reconnaître un lien coupé dans sa partie photo.
  const packed = toBase64Url(await through(JSON.stringify({ v: VERSION, r: shared, p: photoBytes?.length }), new CompressionStream('deflate-raw')))
  return photoBytes ? `${packed}.${toBase64Url(photoBytes)}` : packed
}

/** Type d'image d'après ses premiers octets : « RIFF....WEBP » pour le WebP, JPEG sinon. */
function imageType(bytes: Uint8Array): string {
  const tag = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to))
  return tag(0, 4) === 'RIFF' && tag(8, 12) === 'WEBP' ? 'image/webp' : 'image/jpeg'
}

/** Recette (et photo) d'un lien de partage ; null si le lien est coupé, abîmé ou d'une autre version. */
export async function decodeShare(data: string): Promise<{ recipe: Recipe; photo?: Blob } | null> {
  try {
    const [packed, photoPart, ...rest] = data.split('.')
    if (!packed || rest.length > 0) return null
    const json: unknown = JSON.parse(new TextDecoder().decode(await through(fromBase64Url(packed), new DecompressionStream('deflate-raw'))))
    if (!isObject(json) || json.v !== VERSION || !isShared(json.r)) return null
    const r = json.r
    const recipe: Recipe = {
      ...r,
      remarks: isText(r.remarks) ? r.remarks : '',
      sourceUrl: isText(r.sourceUrl) ? r.sourceUrl : undefined,
      id: 'partage',
      status: 'approuvee',
      createdAt: '',
      updatedAt: '',
    }
    if (recipe.sourceUrl === undefined) delete recipe.sourceUrl
    if (json.p === undefined) return photoPart === undefined ? { recipe } : null
    if (photoPart === undefined) return null
    const bytes = fromBase64Url(photoPart)
    if (bytes.length !== json.p) return null
    return { recipe, photo: new Blob([bytes], { type: imageType(bytes) }) }
  } catch {
    return null
  }
}

/** Lien complet à envoyer : l'adresse de l'appli, puis la page de partage après le « # ». */
export function shareUrl(data: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}#/partage/${data}`
}
