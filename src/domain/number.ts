/** Nombre positif saisi avec virgule ou point ; NaN si vide, invalide ou négatif. */
export function parseDecimal(text: string): number {
  const s = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(s)) return NaN
  return Number(s)
}

export function formatDecimal(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',')
}
