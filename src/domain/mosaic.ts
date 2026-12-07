export type TileSize = 'big' | 'wide' | 'tall' | 'small'

/**
 * Motif de la mosaïque, répété. Sur 2 colonnes il remplit la grille sans trou :
 * grande (2×2), 2 petites, haute (1×2) + 2 petites à côté, large (2×1), puis l'inverse.
 */
const PATTERN: TileSize[] = ['big', 'small', 'small', 'tall', 'small', 'small', 'wide', 'small', 'tall', 'small', 'small', 'small']

/** Taille de la carte à cette position. Une carte haute sans deux cartes après elle laisserait un trou : elle devient petite. */
export function tileSize(index: number, count: number): TileSize {
  const size = PATTERN[index % PATTERN.length]
  return size === 'tall' && index + 2 >= count ? 'small' : size
}

/** FNV-1a 32 bits : rapide et bien réparti, suffisant pour mélanger. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * Ordre aléatoire stable : chaque élément est classé selon le hachage de « graine + id ».
 * Un nouvel élément prend une place au hasard sans déplacer les autres les uns par rapport aux autres.
 */
export function shuffleStable<T extends { id: string }>(items: T[], seed: string): T[] {
  return items
    .map((item) => ({ item, key: hash(`${seed}:${item.id}`) }))
    .sort((a, b) => a.key - b.key || a.item.id.localeCompare(b.item.id))
    .map(({ item }) => item)
}

/** Tirée à chaque ouverture de l'app : l'ordre change d'une ouverture à l'autre, pas pendant la session. */
export const SESSION_SEED = Math.random().toString(36).slice(2)
