import { useLiveQuery } from 'dexie-react-hooks'
import { nextTimestamp } from '../domain/clock'
import type { Recipe, Status } from '../domain/types'
import { notifyLocalChange } from './changes'
import { db } from './db'

export type RecipeDraft = Omit<Recipe, 'createdAt' | 'updatedAt'> & Partial<Pick<Recipe, 'createdAt' | 'updatedAt'>>

const byName = (a: Recipe, b: Recipe) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })

export async function listRecipes(): Promise<Recipe[]> {
  const all = await db.recipes.toArray()
  return all.filter((r) => !r.deletedAt).sort(byName)
}

/** Recette par id, y compris supprimée (deletedAt défini). */
export function getRecipe(id: string): Promise<Recipe | undefined> {
  return db.recipes.get(id)
}

export async function saveRecipe(draft: RecipeDraft): Promise<Recipe> {
  return db.transaction('rw', db.recipes, async () => {
    const existing = await db.recipes.get(draft.id)
    const recipe: Recipe = {
      ...draft,
      createdAt: existing?.createdAt ?? draft.createdAt ?? new Date().toISOString(),
      updatedAt: nextTimestamp(existing?.updatedAt),
    }
    await db.recipes.put(recipe)
    return recipe
  }).then((recipe) => {
    notifyLocalChange()
    return recipe
  })
}

/** Suppression logique : la ligne reste pour que la synchro propage la suppression. */
export async function deleteRecipe(id: string): Promise<void> {
  await db.transaction('rw', db.recipes, async () => {
    const existing = await db.recipes.get(id)
    if (!existing) return
    const at = nextTimestamp(existing.updatedAt)
    await db.recipes.put({ ...existing, deletedAt: at, updatedAt: at })
  })
  notifyLocalChange()
}

/** Range la recette dans Mes recettes (approuvee) ou dans le Catalogue (a-tester). */
export async function setRecipeStatus(id: string, status: Status): Promise<void> {
  const changed = await db.transaction('rw', db.recipes, async () => {
    const existing = await db.recipes.get(id)
    if (!existing) return false
    await db.recipes.put({ ...existing, status, updatedAt: nextTimestamp(existing.updatedAt) })
    return true
  })
  if (changed) notifyLocalChange()
}

export function createEmptyRecipe(status: Status = 'a-tester'): RecipeDraft {
  return {
    id: crypto.randomUUID(),
    name: '',
    status,
    remarks: '',
    servings: 4,
    prepMin: 0,
    cookMin: 0,
    restMin: 0,
    tags: [],
    equipment: [],
    ingredients: [],
    steps: [],
  }
}

/** Liste réactive des recettes non supprimées ; undefined pendant le premier chargement. */
export function useRecipes(): Recipe[] | undefined {
  return useLiveQuery(listRecipes)
}

export function useRecipe(id: string | undefined): Recipe | undefined | null {
  return useLiveQuery(async () => (id ? ((await getRecipe(id)) ?? null) : null), [id])
}
