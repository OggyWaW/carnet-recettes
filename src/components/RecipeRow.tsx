import { Link } from 'react-router-dom'
import { applianceOf, styleOf } from '../domain/catalogue'
import { computeNutrition } from '../domain/nutrition'
import { formatDuration, totalMinutes } from '../domain/time'
import type { Food, Recipe } from '../domain/types'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { RecipeTile } from './RecipeTile'
import './RecipeRow.css'

/** Ligne compacte de la liste du Catalogue : petite image, nom, temps, kcal, appareil et style. */
export function RecipeRow({ recipe, foods }: { recipe: Recipe; foods?: Map<string, Food> }) {
  const photoUrl = usePhotoUrl(recipe.photoId)
  const nutrition = foods ? computeNutrition(recipe, foods) : undefined
  const kcal = nutrition && nutrition.total.kcal > 0 ? Math.round(nutrition.perServing.kcal) : undefined
  const appliance = applianceOf(recipe)
  const style = styleOf(recipe)
  const meta = [formatDuration(totalMinutes(recipe)), kcal !== undefined ? `${kcal} kcal / part` : null, appliance].filter(Boolean)

  return (
    <Link to={`/recette/${recipe.id}`} className="recipe-row">
      <span className="recipe-row__thumb">{photoUrl ? <img src={photoUrl} alt="" /> : <RecipeTile id={recipe.id} name={recipe.name} />}</span>
      <span className="recipe-row__text">
        <span className="recipe-row__name">{recipe.name || 'Sans nom'}</span>
        <span className="recipe-row__meta">
          {style && <span className={`recipe-row__style recipe-row__style--${style === 'Healthy' ? 'healthy' : 'cheat'}`}>{style}</span>}
          {meta.join(' · ')}
        </span>
      </span>
    </Link>
  )
}
