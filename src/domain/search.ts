import { normalize } from './text'
import type { Food } from './types'

const normalizedNames = new WeakMap<Food, string>()

function nameOf(food: Food): string {
  let n = normalizedNames.get(food)
  if (n === undefined) {
    n = normalize(food.name)
    normalizedNames.set(food, n)
  }
  return n
}

/** 0 : le nom commence par la requête ; 1 : un mot commence par elle ; 2 : tous les mots présents ailleurs. */
function score(name: string, query: string): number {
  if (name.startsWith(query)) return 0
  if (new RegExp(`(^|[^a-z0-9])${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(name)) return 1
  return 2
}

/** Aliments dont le nom contient chaque mot de la requête, les plus pertinents d'abord. */
export function searchFoods(foods: Food[], query: string, limit = 8): Food[] {
  const q = normalize(query).replace(/\s+/g, ' ')
  if (q === '') return []
  const words = q.split(' ')

  return foods
    .filter((f) => words.every((w) => nameOf(f).includes(w)))
    .map((f) => ({ f, s: score(nameOf(f), q), len: f.name.length }))
    .sort((a, b) => a.s - b.s || a.len - b.len || a.f.name.localeCompare(b.f.name, 'fr'))
    .slice(0, limit)
    .map((x) => x.f)
}
