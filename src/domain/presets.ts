/** Tags proposés en un geste dans le formulaire. */
export const TAG_PRESETS = [
  'Entrée',
  'Plat',
  'Dessert',
  'Apéro',
  'Petit-déjeuner',
  'Soupe',
  'Salade',
  'Végé',
  'Rapide',
  'Facile',
  'Pour recevoir',
  'Été',
  'Hiver',
]

/** Matériel proposé en un geste dans le formulaire. */
export const EQUIPMENT_PRESETS = [
  'Four',
  'Poêle',
  'Casserole',
  'Cocotte',
  'Wok',
  'Plat à gratin',
  'Moule à gâteau',
  'Plaque du four',
  'Saladier',
  'Fouet',
  'Mixeur plongeant',
  'Blender',
  'Robot pâtissier',
  'Balance',
  'Râpe',
  'Passoire',
  'Rouleau à pâtisserie',
  'Micro-ondes',
  'Airfryer',
]

const key = (s: string) => s.trim().toLocaleLowerCase('fr')

/** Préréglages d'abord, puis les valeurs déjà utilisées dans les recettes (sans doublon, ordre alphabétique). */
export function mergeSuggestions(presets: string[], used: string[]): string[] {
  const seen = new Set(presets.map(key))
  const extra: string[] = []
  for (const raw of used) {
    const v = raw.trim()
    if (!v || seen.has(key(v))) continue
    seen.add(key(v))
    extra.push(v)
  }
  extra.sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
  return [...presets, ...extra]
}
