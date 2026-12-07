import { scaleQuantity } from './units'

/** Quantité entre accolades : nombre (virgule ou point), puis unité libre. Ex. {90 g}, {2}, {1 c. à soupe}. */
const QUANTITY = /\{\s*(\d+(?:[.,]\d+)?)\s*([^{}]*?)\s*\}/g

/** Texte d'une étape avec ses quantités ajustées au nombre de parts (factor = parts choisies / parts de la recette). */
export function scaleStepText(text: string, factor: number): string {
  return text.replace(QUANTITY, (_, number: string, unit: string) => {
    const kind = unit === 'g' || unit === 'ml' ? unit : 'piece'
    const value = scaleQuantity(Number(number.replace(',', '.')), kind, factor)
    const shown = String(value).replace('.', ',')
    return unit ? `${shown} ${unit}` : shown
  })
}
