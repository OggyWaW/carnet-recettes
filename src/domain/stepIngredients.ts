import { shortName } from './fridge'
import { normalize } from './text'
import type { IngredientLine, Step } from './types'

/** Mots d'un texte, sans accents ni pluriel ; « sucre-farine » reste un seul mot, les quantités {…} sont retirées. */
function words(text: string): string[] {
  return normalize(text.replace(/\{[^{}]*\}/g, ' '))
    .replace(/[’']/g, ' ')
    .split(/[^a-z0-9-]+/)
    .filter(Boolean)
    .map((w) => (w.length > 4 ? w.replace(/[sx]$/, '') : w))
}

function contains(haystack: string[], needle: string[]): boolean {
  if (needle.length === 0) return false
  return haystack.some((_, i) => needle.every((w, k) => haystack[i + k] === w))
}

export interface StepIngredient {
  line: IngredientLine
  /** Vrai si une autre étape s'en sert aussi : sa quantité totale ne vaut pas pour cette étape. */
  sharedWithOtherSteps: boolean
}

/**
 * Ingrédients que chaque étape cite, dans l'ordre de la liste d'ingrédients.
 * Nom complet (« huile d’olive ») d'abord ; à défaut, son premier mot (« crème » pour « Crème liquide entière »),
 * sauf si un autre ingrédient de même premier mot est cité en entier dans l'étape.
 */
export function stepIngredients(steps: Step[], ingredients: IngredientLine[]): StepIngredient[][] {
  const names = ingredients.map((line) => {
    const full = words(shortName(line.label))
    // « Cerneaux de noix », « Gousse d’ail » : le mot après « de » suffit souvent (« les noix », « l’ail »).
    const of = full.findIndex((w) => w === 'de' || w === 'd')
    return { line, full, tail: of > 0 && of === full.length - 2 ? full[of + 1] : undefined }
  })
  const fullNames = new Set(names.filter((n) => n.full.length === 1).map((n) => n.full[0]))
  // Un mot que plusieurs ingrédients revendiquent (« noix » : Cerneaux de noix, Noix de muscade) ne suffit pas seul.
  const claimedBy = (word: string, self: (typeof names)[number]) =>
    names.some((o) => o !== self && (o.tail === word || (o.full.length === 1 && o.full[0] === word)))
  const found = steps.map((step) => {
    // « Saler, poivrer » citent le sel et le poivre.
    const text = words(step.text).map((w) => (w === 'saler' ? 'sel' : w === 'poivrer' ? 'poivre' : w))
    const full = names.filter((n) => contains(text, n.full))
    const fullHeads = new Set(full.map((n) => n.full[0]))
    const byHead = names.filter(
      (n) => !full.includes(n) && n.full.length > 1 && !fullHeads.has(n.full[0]) && !claimedBy(n.full[0], n) && text.includes(n.full[0]),
    )
    const byTail = names.filter(
      (n) => n.tail && !full.includes(n) && !byHead.includes(n) && !fullNames.has(n.tail) && text.includes(n.tail),
    )
    return new Set([...full, ...byHead, ...byTail].map((n) => n.line.id))
  })
  return found.map((ids, i) =>
    ingredients
      .filter((line) => ids.has(line.id))
      .map((line) => ({ line, sharedWithOtherSteps: found.some((other, k) => k !== i && other.has(line.id)) })),
  )
}
