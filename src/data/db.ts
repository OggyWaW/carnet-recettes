import { Dexie, type EntityTable } from 'dexie'
import type { Recipe } from '../domain/types'

export interface PhotoRecord {
  id: string
  blob: Blob
  /** false tant que la photo n'est pas envoyée sur OneDrive. */
  synced: boolean
}

export interface MetaRecord {
  key: string
  value: unknown
}

/** Base locale de l'appareil : source de vérité hors ligne, fusionnée avec OneDrive par la synchro. */
export const db = new Dexie('carnet-recettes') as Dexie & {
  recipes: EntityTable<Recipe, 'id'>
  photos: EntityTable<PhotoRecord, 'id'>
  meta: EntityTable<MetaRecord, 'key'>
}

db.version(1).stores({
  recipes: 'id, updatedAt',
  photos: 'id, synced',
  meta: 'key',
})
