export const MIN_SERVINGS = 1
export const MAX_SERVINGS = 12

const clampServings = (n: number) => Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(n) || MIN_SERVINGS))

/** Nombre de parts lu dans l'adresse (?parts=N) ; à défaut, celui de la recette. */
export function readServings(param: string | null, recipeServings: number): number {
  const n = Number(param)
  return clampServings(param && Number.isFinite(n) ? n : recipeServings)
}

/** Suffixe d'adresse qui transporte le nombre de parts entre la fiche et le mode cuisine. */
export function partsQuery(servings: number, recipeServings: number): string {
  return servings === readServings(null, recipeServings) ? '' : `?parts=${servings}`
}
