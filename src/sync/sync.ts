import { db } from '../data/db'
import { getShopping } from '../data/shopping'
import { loadFoods } from '../data/foods'
import { getTracking, putTracking, readTracking } from '../data/tracking'
import { getWeek, WEEK_KEY } from '../data/week'
import type { ShoppingState } from '../domain/shopping'
import { copyPastDays, EMPTY_TRACKING, type TrackingState } from '../domain/tracking'
import type { Recipe } from '../domain/types'
import { localDate, type PlannedSlot } from '../domain/week'
import { AuthRequiredError, createGraph, OfflineError, type Graph, type TokenProvider } from './graph'
import { mergeRecipes, mergeShopping, mergeTracking, mergeWeek } from './merge'

export type SyncResult = 'ok' | 'offline' | 'auth-required' | 'conflict-retry' | 'tracking-unreadable'

/** Fichier distant illisible qu'on ne doit pas écraser. */
export class UnreadableFileError extends Error {
  readonly file: string
  constructor(file: string) {
    super(`OneDrive : ${file} est illisible`)
    this.file = file
  }
}

/** Contenu de carnet.json dans le dossier d'application OneDrive. */
export interface RemoteData {
  version: 1
  recipes: Recipe[]
  shopping: ShoppingState
}

/** Contenu de semaine.json, dans le même dossier. */
export interface RemoteWeek {
  version: 1
  slots: PlannedSlot[]
}

/** Contenu de suivi.json : profil, pesées et journal des repas, sans limite de durée. */
export interface RemoteTracking extends TrackingState {
  version: 1
}

const FILE = 'carnet.json'
const WEEK_FILE = 'semaine.json'
const TRACKING_FILE = 'suivi.json'
const SHOPPING_KEY = 'shopping'

/**
 * Une photo distante sans recette n'est supprimée qu'après ce délai : un autre appareil
 * peut l'avoir envoyée juste avant d'écrire la recette qui la référence.
 */
const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000

const photoPath = (id: string) => `photos/${id}.jpg`

/**
 * Synchronise la base locale avec OneDrive : lecture de carnet.json, fusion « le plus récent gagne »,
 * écriture locale puis écriture distante conditionnée par l'eTag (une seule nouvelle tentative), puis photos.
 */
export async function syncNow(getToken: TokenProvider, now = Date.now()): Promise<SyncResult> {
  const graph = createGraph(getToken)
  try {
    const merged = await withRetry(() => syncFile(graph))
    if (!merged) return 'conflict-retry'
    const week = await withRetry(() => syncWeekFile(graph, localDate(new Date(now))))
    // Les photos suivent carnet.json, à jour même si semaine.json doit être retenté.
    await syncPhotos(graph, merged.recipes, now)
    if (!week) return 'conflict-retry'
    // En dernier : un suivi.json illisible ne bloque ni les recettes, ni le planning, ni les photos.
    const tracking = await withRetry(() => syncTrackingFile(graph, localDate(new Date(now))))
    if (!tracking) return 'conflict-retry'
    await db.meta.put({ key: 'lastSync', value: new Date(now).toISOString() })
    return 'ok'
  } catch (e) {
    if (e instanceof UnreadableFileError && e.file === TRACKING_FILE) return 'tracking-unreadable'
    if (e instanceof OfflineError) return 'offline'
    if (e instanceof AuthRequiredError) return 'auth-required'
    throw e
  }
}

/** Un essai, plus une nouvelle tentative si le fichier a changé entre lecture et écriture. */
async function withRetry<T>(run: () => Promise<T | null>): Promise<T | null> {
  return (await run()) ?? (await run())
}

/**
 * Un aller-retour sur un fichier JSON : lecture (undefined si absent), fusion locale, écriture conditionnée par l'eTag.
 * Renvoie null si le fichier a changé entre lecture et écriture.
 */
async function roundTrip<T>(
  graph: Graph,
  file: string,
  mergeLocal: (remote: unknown) => Promise<T>,
  { unreadableAsEmpty = false } = {},
): Promise<T | null> {
  const item = await graph.getItem(file)
  let remote: unknown = undefined
  if (item) {
    const res = await graph.download(item)
    try {
      remote = await res.json()
    } catch {
      if (!unreadableAsEmpty) throw new UnreadableFileError(file)
    }
  }
  const merged = await mergeLocal(remote)

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  let query = ''
  if (item) headers['If-Match'] = item.eTag
  else {
    // Fichier absent : le créer sans écraser celui qu'un autre appareil aurait créé entre-temps.
    headers['If-None-Match'] = '*'
    query = '?@microsoft.graph.conflictBehavior=fail'
  }
  const res = await graph.put(file, JSON.stringify(merged), headers, query)
  if (res.status === 412 || res.status === 409) return null
  if (!res.ok) throw new Error(`OneDrive : écriture de ${file} a échoué (${res.status})`)
  return merged
}

/** carnet.json : recettes et courses. */
function syncFile(graph: Graph): Promise<RemoteData | null> {
  return roundTrip(graph, FILE, async (data) => {
    const remote = normalizeRemote((data ?? {}) as Partial<RemoteData>)
    // Relecture locale dans la transaction : une modification faite pendant le téléchargement n'est pas perdue.
    return db.transaction('rw', db.recipes, db.meta, async () => {
      const recipes = mergeRecipes(await db.recipes.toArray(), remote.recipes)
      const shopping = mergeShopping(await getShopping(), remote.shopping)
      await db.recipes.bulkPut(recipes)
      await db.meta.put({ key: SHOPPING_KEY, value: shopping })
      return { version: 1 as const, recipes, shopping }
    })
  })
}

/** semaine.json : fichier à part, qu'un appareil resté sur l'ancienne version ne réécrit jamais. */
function syncWeekFile(graph: Graph, today: string): Promise<RemoteWeek | null> {
  return roundTrip(graph, WEEK_FILE, async (data) => {
    const slots = (data as Partial<RemoteWeek> | null)?.slots
    const remote = { slots: Array.isArray(slots) ? slots : [] }
    return db.transaction('rw', db.meta, async () => {
      const merged = mergeWeek(await getWeek(), remote, today)
      await db.meta.put({ key: WEEK_KEY, value: merged })
      return { version: 1 as const, slots: merged.slots }
    })
    // Un planning illisible ne doit pas bloquer toute la synchro : il est remplacé par le planning local.
  }, { unreadableAsEmpty: true })
}

/**
 * suivi.json : l'historique ne se reconstruit pas, donc un fichier illisible, mal formé ou d'une version
 * plus récente n'est jamais écrasé. Après fusion, les repas prévus des jours passés sont recopiés dans le journal.
 */
async function syncTrackingFile(graph: Graph, today: string): Promise<RemoteTracking | null> {
  // Hors de la transaction (pas de fetch dedans) ; sans table, la recopie attend la prochaine fois.
  const foods = await loadFoods().catch(() => undefined)
  return roundTrip(graph, TRACKING_FILE, async (data) => {
    // Fichier absent : premier envoi. Un fichier dont le contenu est null est illisible, pas vide.
    const remote = data === undefined ? EMPTY_TRACKING : readRemoteTracking(data)
    if (!remote) throw new UnreadableFileError(TRACKING_FILE)
    return db.transaction('rw', db.meta, db.recipes, async () => {
      let merged = mergeTracking(await getTracking(), remote)
      if (foods) {
        const recipes = new Map((await db.recipes.toArray()).map((r) => [r.id, r]))
        merged = copyPastDays(merged, await getWeek(), today, recipes, foods)
      }
      await putTracking(merged)
      return { version: 1 as const, ...merged }
    })
  })
}

function readRemoteTracking(data: unknown): TrackingState | undefined {
  const version = (data as { version?: unknown } | null)?.version
  if (version !== undefined && version !== 1) return undefined
  return readTracking(data)
}

/** Remplace suivi.json par le suivi de cet appareil, quel que soit son contenu (choix de l'utilisateur). */
export async function replaceRemoteTracking(getToken: TokenProvider): Promise<void> {
  const graph = createGraph(getToken)
  const body: RemoteTracking = { version: 1, ...(await getTracking()) }
  const res = await graph.put(TRACKING_FILE, JSON.stringify(body), { 'Content-Type': 'application/json' })
  if (!res.ok) throw new Error(`OneDrive : écriture de ${TRACKING_FILE} a échoué (${res.status})`)
}

function normalizeRemote(data: Partial<RemoteData>): RemoteData {
  return {
    version: 1,
    recipes: Array.isArray(data.recipes) ? data.recipes : [],
    shopping: {
      entries: data.shopping?.entries ?? [],
      checked: data.shopping?.checked ?? [],
    },
  }
}

async function syncPhotos(graph: Graph, recipes: Recipe[], now: number): Promise<void> {
  const used = new Set(recipes.filter((r) => !r.deletedAt && r.photoId).map((r) => r.photoId!))
  const local = await db.photos.toArray()
  const localIds = new Set(local.map((p) => p.id))

  for (const photo of local) {
    if (!used.has(photo.id)) {
      // Une photo pas encore envoyée peut appartenir à une recette en cours d'enregistrement : gardée.
      if (photo.synced) await db.photos.delete(photo.id)
      continue
    }
    if (photo.synced) continue
    const res = await graph.put(photoPath(photo.id), photo.blob, { 'Content-Type': 'image/jpeg' })
    if (!res.ok) throw new Error(`OneDrive : envoi de la photo a échoué (${res.status})`)
    await db.photos.update(photo.id, { synced: true })
  }

  for (const id of used) {
    if (localIds.has(id)) continue
    const item = await graph.getItem(photoPath(id))
    if (!item) continue // pas encore envoyée par l'autre appareil : nouvel essai à la prochaine synchro
    const blob = await (await graph.download(item)).blob()
    await db.photos.put({ id, blob, synced: true })
  }

  for (const child of await graph.list('photos')) {
    const id = child.name.replace(/\.jpg$/, '')
    const age = now - Date.parse(child.lastModifiedDateTime)
    if (!used.has(id) && age > ORPHAN_AGE_MS) await graph.remove(photoPath(id))
  }
}
