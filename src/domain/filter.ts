import { normalize } from './text'
import type { Recipe, Status } from './types'

/** Recettes dont le nom ou un ingrédient contient chaque mot de la requête, filtrées par tag et statut. */
export function filterRecipes(recipes: Recipe[], q: string, tag: string | null, status: Status | null): Recipe[] {
  const words = normalize(q).split(/\s+/).filter(Boolean)
  return recipes.filter((r) => {
    if (tag && !r.tags.includes(tag)) return false
    if (status && r.status !== status) return false
    if (words.length === 0) return true
    const haystack = normalize([r.name, ...r.ingredients.map((i) => i.label)].join(' | '))
    return words.every((w) => haystack.includes(w))
  })
}

export function allTags(recipes: Recipe[]): string[] {
  return [...new Set(recipes.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
}
