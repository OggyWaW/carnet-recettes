/** « 1 950 » : arrondi à l'unité, espaces des milliers à la française. */
export const formatKcal = (kcal: number) => Math.round(kcal).toLocaleString('fr-FR')

/** « 82 » : grammes arrondis. */
export const formatGrams = (g: number) => Math.round(g).toLocaleString('fr-FR')

/** « pas mangé », « ½ part », « 1 part », « 1 ½ part », « 2 parts ». */
export function portionLabel(portions: number): string {
  if (portions === 0) return 'pas mangé'
  const whole = Math.floor(portions)
  const half = portions - whole === 0.5
  const text = half ? (whole === 0 ? '½' : `${whole} ½`) : String(portions)
  return `${text} part${portions >= 2 ? 's' : ''}`
}

/** « 78,4 » */
export const formatKg = (kg: number) => kg.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** « 12,5 » ou « 12.5 » ; vide → undefined ; NaN si illisible. */
export function parseDecimal(text: string): number | undefined {
  const t = text.trim().replace(',', '.')
  return t === '' ? undefined : Number(t)
}
