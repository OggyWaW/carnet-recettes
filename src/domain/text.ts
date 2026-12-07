/** Minuscules, sans accents ni ligatures, espaces de bord retirés : base de toute comparaison de texte. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}
