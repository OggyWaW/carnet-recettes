import { normalize } from './text'
import { totalMinutes } from './time'
import type { Food, IngredientLine, Recipe } from './types'

/** « Courgette, pulpe et peau, crue » → « Courgette » ; « Beurre doux (base) » → « Beurre doux ». */
export function shortName(text: string): string {
  return text
    .split(',')[0]
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Clé de comparaison : nom court normalisé, sans pluriel.
 * « Courgettes », « Courgette, crue » et « Courgette, cuite » donnent toutes « courgette ».
 * Les mots de 4 lettres ou moins gardent leur fin (« riz », « pois », « noix »).
 */
export function foodKey(text: string): string {
  return normalize(shortName(text))
    .replace(/[’']/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 4 ? w.replace(/[sx]$/, '') : w))
    .join(' ')
}

/**
 * Noms composés et les mots qu'ils cachent : dans ces noms, ces mots désignent autre chose.
 * « Pomme » ne doit pas trouver « Pommes de terre », ni « Beurre » les « Haricots beurre »,
 * ni « Pâtes » la « Pâte brisée » ; « Coco » trouve bien le « Lait de coco ».
 */
const COMPOUNDS: Record<string, string[]> = {
  'pomme de terre': ['pomme', 'terre'],
  'pomme de terre noisette': ['noisette'],
  'brocoli a pomme': ['pomme'],
  'lait de coco': ['lait'],
  'noix de coco': ['noix'],
  'au lait': ['lait'],
  'beurre de cacahuete': ['beurre'],
  'haricot beurre': ['haricot', 'beurre'],
  'creme de marron': ['creme'],
  'pate de curry': ['pate'],
  'pate brisee': ['pate'],
  'pate feuilletee': ['pate'],
  'pate sablee': ['pate'],
  'pate a pizza': ['pate'],
  'pate a tartiner': ['pate'],
  'pate d amande': ['pate'],
  'pate d arachide': ['pate'],
}

/** Vrai si la suite de mots a se trouve, mots entiers, dans b. */
const inside = (a: string, b: string) => ` ${b} `.includes(` ${a} `)

/** Vrai si l'aliment choisi (clé) apparaît comme suite de mots entière dans le nom (clé), hors nom composé qui le cache. */
export function sameFood(pick: string, term: string): boolean {
  if (!pick || !inside(pick, term)) return false
  return !Object.entries(COMPOUNDS).some(([c, hidden]) => hidden.includes(pick) && inside(c, term))
}

/** Clés d'une ligne : son libellé et, si l'aliment est connu, son nom Ciqual. */
export function lineTerms(line: IngredientLine, foods?: Map<string, Food>): string[] {
  const food = line.ciqualCode ? foods?.get(line.ciqualCode) : undefined
  return [foodKey(line.label), ...(food ? [foodKey(food.name)] : [])].filter(Boolean)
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
      const terms = recipe.ingredients.flatMap((l) => lineTerms(l, foods))
      return { recipe, used: picked.filter((p) => terms.some((t) => sameFood(foodKey(p), t))) }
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

/** Aliments proposables : ceux de mes recettes (tels que je les ai écrits), puis toute la table Ciqual. */
export function fridgeOptions(foods: Food[], recipes: Recipe[], foodMap?: Map<string, Food>): FridgeOption[] {
  const byCode = foodMap ?? new Map(foods.map((f) => [f.code, f]))
  const terms = live(recipes).flatMap((r) => r.ingredients.flatMap((l) => lineTerms(l, byCode)))
  const options = new Map<string, FridgeOption>()
  for (const r of live(recipes)) {
    for (const l of r.ingredients) {
      const label = shortName(l.label)
      const key = foodKey(label)
      if (key && !options.has(key)) options.set(key, { label, inRecipes: true })
    }
  }
  // Tri rapide : un aliment dont un mot manque à toutes mes recettes n'y est pas.
  const words = new Set(terms.flatMap((t) => t.split(' ')))
  for (const f of foods) {
    const label = shortName(f.name)
    const key = foodKey(label)
    if (!key || options.has(key)) continue
    const inRecipes = key.split(' ').every((w) => words.has(w)) && terms.some((t) => sameFood(key, t))
    options.set(key, { label, inRecipes })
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

/** Placard plutôt que frigo : jamais proposés en raccourci. */
const STAPLES = [
  'eau', 'sel', 'poivre', 'huile', 'sucre', 'cassonade', 'farine', 'levure', 'bouillon', 'vinaigre', 'epice',
  'bicarbonate', 'maizena', 'fecule', 'cumin', 'paprika', 'cannelle', 'curcuma', 'muscade', 'curry',
  'herbe de provence', 'laurier', 'vanille', 'cacao',
]

/** Un ingrédient de placard, où que soit le mot : « Fleur de sel », « Gros sel », « Sucre vanillé ». */
const isStaple = (key: string) => STAPLES.some((s) => sameFood(s, key))

/**
 * Aliments périssables présents dans le plus grand nombre de mes recettes, écrits comme dans mes fiches.
 * Une variante (« Beurre doux ») rejoint l'aliment plus simple s'il existe (« Beurre ») : un seul raccourci, qui les trouve toutes.
 */
export function frequentFoods(recipes: Recipe[], limit = 8): string[] {
  const groups = new Map<string, { label: string; recipes: Set<string> }>()
  for (const r of live(recipes)) {
    for (const l of r.ingredients) {
      const label = shortName(l.label)
      const key = foodKey(label)
      if (!key || isStaple(key)) continue
      const group = groups.get(key) ?? { label, recipes: new Set<string>() }
      group.recipes.add(r.id)
      groups.set(key, group)
    }
  }
  // Des noms les plus courts aux plus longs : chaque variante rejoint le premier aliment plus simple qu'elle contient.
  const keys = [...groups.keys()].sort((a, b) => a.length - b.length)
  for (const key of keys) {
    const parent = keys.find((k) => k !== key && groups.has(k) && sameFood(k, key))
    if (!parent) continue
    for (const id of groups.get(key)!.recipes) groups.get(parent)!.recipes.add(id)
    groups.delete(key)
  }
  return [...groups.values()]
    .sort((a, b) => b.recipes.size - a.recipes.size || byFr(a.label, b.label))
    .slice(0, limit)
    .map((g) => g.label)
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
