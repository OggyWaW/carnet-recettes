import type { Food } from '../domain/types'

/** Ligne de public/ciqual.json : [code, nom, groupe, kcal, protéines, glucides, lipides] pour 100 g. */
type Row = [string, string, string, number, number, number, number]

let cache: Promise<Map<string, Food>> | null = null

/** Table Ciqual embarquée, chargée une seule fois (mise en cache hors ligne par le service worker). */
export function loadFoods(): Promise<Map<string, Food>> {
  if (!cache) {
    cache = fetchFoods().catch((err: unknown) => {
      cache = null
      throw err
    })
  }
  return cache
}

async function fetchFoods(): Promise<Map<string, Food>> {
  const res = await fetch(`${import.meta.env.BASE_URL}ciqual.json`)
  if (!res.ok) throw new Error(`Table des aliments indisponible (${res.status})`)
  const rows = (await res.json()) as Row[]
  return new Map(
    rows.map(([code, name, group, kcal, protein, carbs, fat]) => [code, { code, name, group, kcal, protein, carbs, fat }]),
  )
}

/** Pour les tests uniquement. */
export function resetFoodsCache(): void {
  cache = null
}
