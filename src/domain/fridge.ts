import { normalize } from './text'
import { totalMinutes } from './time'
import type { Food, IngredientLine, Recipe } from './types'

/** « Courgette, pulpe et peau, crue » → « Courgette » : le nom Ciqual sans ses précisions. */
export function shortName(text: string): string {
  return text.split(',')[0].trim()
}

/**
 * Clé de comparaison d'un aliment : nom court normalisé, sans pluriel.
 * « Courgettes », « Courgette, crue » et « Courgette, cuite » donnent toutes « courgette ».
 * Les mots de 4 lettres ou moins gardent leur fin (« riz », « pois », « noix »).
 */
export function foodKey(text: string): string {
  return normalize(shortName(text))
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 4 ? w.replace(/[sx]$/, '') : w))
    .join(' ')
}

/** Nom affiché d'une ligne : nom court Ciqual si l'aliment est connu, sinon le libellé saisi. */
function lineLabel(line: IngredientLine, foods?: Map<string, Food>): string {
  const food = line.ciqualCode ? foods?.get(line.ciqualCode) : undefined
  return food ? shortName(food.name) : line.label.trim()
}

export function lineKey(line: IngredientLine, foods?: Map<string, Food>): string {
  return foodKey(lineLabel(line, foods))
}

const live = (recipes: Recipe[]) => recipes.filter((r) => !r.deletedAt)

const byFr = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' })

export interface FridgeMatch {
  recipe: Recipe
  /** Aliments choisis que la recette utilise, dans l'ordre du choix. */
  used: string[]
}

/** Recettes qui utilisent au moins un aliment choisi : les plus d'aliments d'abord, puis les plus rapides. */
export function matchRecipes(recipes: Recipe[], picked: string[], foods?: Map<string, Food>): FridgeMatch[] {
  return live(recipes)
    .map((recipe) => {
      const keys = new Set(recipe.ingredients.map((l) => lineKey(l, foods)).filter(Boolean))
      return { recipe, used: picked.filter((p) => keys.has(foodKey(p))) }
    })
    .filter((m) => m.used.length > 0)
    .sort(
      (a, b) =>
        b.used.length - a.used.length ||
        totalMinutes(a.recipe) - totalMinutes(b.recipe) ||
        byFr(a.recipe.name, b.recipe.name),
    )
}

export interface FridgeOption {
  label: string
  /** Vrai si au moins une de mes recettes contient cet aliment. */
  inRecipes: boolean
}

/** Aliments proposables : ceux de mes recettes (libellés libres compris), puis toute la table Ciqual. */
export function fridgeOptions(foods: Food[], recipes: Recipe[]): FridgeOption[] {
  const byCode = new Map(foods.map((f) => [f.code, f]))
  const options = new Map<string, FridgeOption>()
  for (const r of live(recipes)) {
    for (const l of r.ingredients) {
      const label = lineLabel(l, byCode)
      const key = foodKey(label)
      if (key && !options.has(key)) options.set(key, { label, inRecipes: true })
    }
  }
  for (const f of foods) {
    const label = shortName(f.name)
    const key = foodKey(label)
    if (key && !options.has(key)) options.set(key, { label, inRecipes: false })
  }
  return [...options.values()]
}

const optionKeys = new WeakMap<FridgeOption, string>()
function keyOf(o: FridgeOption): string {
  let k = optionKeys.get(o)
  if (k === undefined) {
    k = foodKey(o.label)
    optionKeys.set(o, k)
  }
  return k
}

/** Options dont le nom contient chaque mot saisi, sans les aliments déjà choisis. */
export function searchFridge(options: FridgeOption[], query: string, exclude: string[], limit = 8): FridgeOption[] {
  const q = foodKey(query)
  if (q === '') return []
  const words = q.split(' ')
  const excluded = new Set(exclude.map(foodKey))
  return options
    .filter((o) => !excluded.has(keyOf(o)) && words.every((w) => keyOf(o).includes(w)))
    .map((o) => ({ o, starts: keyOf(o).startsWith(q) ? 0 : 1 }))
    .sort(
      (a, b) =>
        Number(b.o.inRecipes) - Number(a.o.inRecipes) ||
        a.starts - b.starts ||
        a.o.label.length - b.o.label.length ||
        byFr(a.o.label, b.o.label),
    )
    .slice(0, limit)
    .map((x) => x.o)
}

/** Aliments présents dans le plus grand nombre de mes recettes. */
export function frequentFoods(recipes: Recipe[], foods?: Map<string, Food>, limit = 8): string[] {
  const counts = new Map<string, { label: string; count: number }>()
  for (const r of live(recipes)) {
    const seen = new Set<string>()
    for (const l of r.ingredients) {
      const label = lineLabel(l, foods)
      const key = foodKey(label)
      if (!key || seen.has(key)) continue
      seen.add(key)
      const entry = counts.get(key)
      if (entry) entry.count++
      else counts.set(key, { label, count: 1 })
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || byFr(a.label, b.label))
    .slice(0, limit)
    .map((e) => e.label)
}

/** « a », « a et b », « a, b et c ». */
function frenchList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`
}

/** Message à coller dans la conversation avec Claude quand le carnet ne suffit pas. */
export function claudeMessage(picked: string[]): string {
  return `Trouve-moi 3 recettes avec ${frenchList(picked.map((p) => p.toLocaleLowerCase('fr')))}, à ajouter au Catalogue.`
}
