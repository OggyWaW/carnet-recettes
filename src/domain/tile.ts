const COLORS = ['#1D4733', '#8A1F35'] as const

/** Couleur stable d'une recette sans photo : vert foncé ou bordeaux selon son identifiant. */
export function tileColor(id: string): (typeof COLORS)[number] {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}

/** Initiale affichée sur la tuile ; « ? » pour une recette sans nom. */
export function tileInitial(name: string): string {
  const first = [...name.trim()][0]
  return first ? first.toLocaleUpperCase('fr') : '?'
}
