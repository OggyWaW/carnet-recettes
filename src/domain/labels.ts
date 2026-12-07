import type { Status } from './types'

/** Le statut range la recette : approuvee = Mes recettes, a-tester = Catalogue. */
export const STATUS_LABELS: Record<Status, string> = {
  'approuvee': 'Mes recettes',
  'a-tester': 'Catalogue',
}

/** Liste où vit une recette, selon son statut. */
export const SPACE_PATH: Record<Status, string> = {
  'approuvee': '/',
  'a-tester': '/catalogue',
}
