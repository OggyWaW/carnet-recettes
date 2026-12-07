import { normalize } from './text'
import type { Food, IngredientLine, Unit } from './types'

export const SPOON_GRAMS = { cas: 15, cac: 5 } as const

/**
 * Poids par défaut d'une pièce (g), indexé par début de nom d'aliment normalisé.
 * Un préfixe couvre toutes les variantes Ciqual (« Oignon, cru », « Oignon, rouge, cru »).
 */
export const PIECE_WEIGHTS: Record<string, number> = {
  'oeuf': 50,
  'oeuf de caille': 10,
  'oignon': 110,
  'echalote': 30,
  'ail': 5,
  'citron': 120,
  'tomate': 120,
  'carotte': 100,
  'pomme de terre': 150,
  'pomme': 150,
  'banane': 120,
  'courgette': 200,
  'poivron': 150,
  'avocat': 150,
}

/** Densité (g/ml) par début de nom d'aliment normalisé ; absente = 1 g/ml. */
export const DENSITIES: Record<string, number> = {
  'huile': 0.92,
  'lait': 1.03,
  'lait de coco': 1.0,
  'creme': 1.0,
  'miel': 1.4,
  "sirop d'erable": 1.32,
}

/** Valeur de la clé la plus longue dont le nom commence par elle (limite de mot respectée). */
function lookupByPrefix(table: Record<string, number>, food?: Food): number | undefined {
  if (!food) return undefined
  const name = normalize(food.name)
  const key = Object.keys(table)
    .sort((a, b) => b.length - a.length)
    .find((k) => name.startsWith(k) && !/[a-z]/.test(name.charAt(k.length)))
  return key === undefined ? undefined : table[key]
}

/** Poids d'une unité (g) ou densité (g/ml) proposé par défaut ; undefined si inconnu ou sans objet (g). */
export function defaultGramsPerUnit(unit: Unit, food?: Food): number | undefined {
  switch (unit) {
    case 'g':
      return undefined
    case 'ml':
      return lookupByPrefix(DENSITIES, food) ?? 1
    case 'cas':
    case 'cac':
      return SPOON_GRAMS[unit]
    case 'piece':
      return lookupByPrefix(PIECE_WEIGHTS, food)
  }
}

/** Poids en grammes de la ligne, ou null si impossible à déterminer. */
export function toGrams(line: IngredientLine, food?: Food): number | null {
  const q = line.quantity
  switch (line.unit) {
    case 'g':
      return q
    case 'ml':
      return q * (line.gramsPerUnit ?? lookupByPrefix(DENSITIES, food) ?? 1)
    case 'cas':
    case 'cac':
      return q * (line.gramsPerUnit ?? SPOON_GRAMS[line.unit])
    case 'piece': {
      const w = line.gramsPerUnit ?? lookupByPrefix(PIECE_WEIGHTS, food)
      return w === undefined ? null : q * w
    }
  }
}

/** Quantité ajustée au nombre de parts, arrondie pour rester lisible en cuisine. */
export function scaleQuantity(q: number, unit: Unit, factor: number): number {
  const v = q * factor
  if (q <= 0) return 0
  if (unit === 'g' || unit === 'ml') {
    return v >= 50 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v))
  }
  return Math.max(0.5, Math.round(v * 2) / 2)
}

const UNIT_LABELS: Record<Unit, [string, string]> = {
  g: ['g', 'g'],
  ml: ['ml', 'ml'],
  piece: ['pièce', 'pièces'],
  cas: ['c. à soupe', 'c. à soupe'],
  cac: ['c. à café', 'c. à café'],
}

export function formatQuantity(q: number, unit: Unit): string {
  const n = String(Math.round(q * 100) / 100).replace('.', ',')
  const [one, many] = UNIT_LABELS[unit]
  return `${n} ${q >= 2 ? many : one}`
}
