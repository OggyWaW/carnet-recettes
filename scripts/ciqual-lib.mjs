// Transformation des données Ciqual brutes en lignes compactes pour public/ciqual.json.
// Format d'une ligne : [code, nom, groupe, kcal, protéines, glucides, lipides] pour 100 g.

/** Valeur Ciqual (« 12,3 », « < 0,5 », « traces », « - ») en nombre ; inconnu ou trace = 0. */
export function parseValue(raw) {
  if (raw === undefined || raw === null) return 0
  const s = String(raw).trim().toLowerCase()
  if (s === '' || s === '-' || s.startsWith('<') || s.startsWith('traces')) return 0
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

const hasValue = (raw) => {
  const s = raw === undefined || raw === null ? '' : String(raw).trim()
  return s !== '' && s !== '-'
}

const round1 = (n) => Math.round(n * 10) / 10

/**
 * @param {{code: string, name: string, group: string, kcal?: string, protein?: string, carbs?: string, fat?: string}[]} foods
 * @returns {[string, string, string, number, number, number, number][]}
 */
export function buildRows(foods) {
  return foods
    .filter((f) => hasValue(f.kcal))
    .map((f) => [
      String(f.code).trim(),
      f.name.trim(),
      f.group.trim(),
      Math.round(parseValue(f.kcal)),
      round1(parseValue(f.protein)),
      round1(parseValue(f.carbs)),
      round1(parseValue(f.fat)),
    ])
    .sort((a, b) => a[1].localeCompare(b[1], 'fr'))
}
