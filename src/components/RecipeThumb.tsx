import type { Recipe } from '../domain/types'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { RecipeTile } from './RecipeTile'
import './RecipeThumb.css'

/** Vignette carrée d'une recette : sa photo, sinon la tuile à initiale. Décorative. */
export function RecipeThumb({ recipe, size, round = false }: { recipe: Recipe; size: number; round?: boolean }) {
  const url = usePhotoUrl(recipe.photoId)
  return (
    <span className={`recipe-thumb${round ? ' recipe-thumb--round' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      {url ? <img src={url} alt="" /> : <RecipeTile id={recipe.id} name={recipe.name} />}
    </span>
  )
}
