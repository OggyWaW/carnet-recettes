import type { Recipe } from './types'

/** Catégories du menu, dans l'ordre d'un repas, avec leur titre au pluriel. */
export const CATEGORIES = [
  { tag: 'Entrée', label: 'Entrées' },
  { tag: 'Plat', label: 'Plats' },
  { tag: 'Dessert', label: 'Desserts' },
  { tag: 'Apéro', label: 'Apéros' },
] as const

export const OTHER_LABEL = 'Autres'

/** Étiquettes de style ; une recette sans l'une d'elles est « normale ». */
export const STYLES = ['Healthy', 'Cheat meal'] as const

/** Appareils montrés dans la liste, du plus distinctif au plus courant. */
const APPLIANCES = ['Cookeo', 'Airfryer', 'Micro-ondes', 'Four']

const byFr = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' })

/** Première catégorie de la recette dans l'ordre du menu, ou null. */
export function categoryOf(recipe: Recipe): string | null {
  return CATEGORIES.find((c) => recipe.tags.includes(c.tag))?.tag ?? null
}

export function styleOf(recipe: Recipe): string | null {
  return STYLES.find((s) => recipe.tags.includes(s)) ?? null
}

export function applianceOf(recipe: Recipe): string | null {
  return APPLIANCES.find((a) => recipe.equipment.includes(a)) ?? null
}

export interface CategoryGroup {
  key: string
  label: string
  recipes: Recipe[]
}

/** Groupes non vides dans l'ordre du menu, recettes par ordre alphabétique ; sans catégorie à la fin. */
export function groupByCategory(recipes: Recipe[]): CategoryGroup[] {
  const sorted = [...recipes].sort((a, b) => byFr(a.name, b.name))
  const groups: CategoryGroup[] = CATEGORIES.map((c) => ({
    key: c.tag,
    label: c.label,
    recipes: sorted.filter((r) => categoryOf(r) === c.tag),
  }))
  groups.push({ key: 'autres', label: OTHER_LABEL, recipes: sorted.filter((r) => categoryOf(r) === null) })
  return groups.filter((g) => g.recipes.length > 0)
}
