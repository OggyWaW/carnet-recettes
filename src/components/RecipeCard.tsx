import { Link } from 'react-router-dom'
import { computeNutrition } from '../domain/nutrition'
import { formatDuration, totalMinutes } from '../domain/time'
import type { Food, Recipe } from '../domain/types'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { RecipeTile } from './RecipeTile'
import { StatusBadge } from './StatusBadge'
import './RecipeCard.css'

/** Tuile de la mosaïque : photo (ou aplat + initiale), statut en haut, nom et infos en bas. */
export function RecipeCard({ recipe, foods }: { recipe: Recipe; foods?: Map<string, Food> }) {
  const photoUrl = usePhotoUrl(recipe.photoId)
  const nutrition = foods ? computeNutrition(recipe, foods) : undefined
  const kcal = nutrition && nutrition.total.kcal > 0 ? Math.round(nutrition.perServing.kcal) : undefined

  return (
    <Link to={`/recette/${recipe.id}`} className="recipe-card">
      {photoUrl ? (
        <img className="recipe-card__photo" src={photoUrl} alt="" />
      ) : (
        <div className="recipe-card__photo">
          <RecipeTile id={recipe.id} name={recipe.name} />
        </div>
      )}
      <div className="recipe-card__status">
        <StatusBadge status={recipe.status} />
      </div>
      <div className="recipe-card__body">
        <span className="recipe-card__name">{recipe.name || 'Sans nom'}</span>
        <div className="recipe-card__meta">
          <span className="recipe-card__time">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2M9 2h6" />
            </svg>
            {formatDuration(totalMinutes(recipe))}
          </span>
          {kcal !== undefined && <span>{kcal} kcal / part</span>}
        </div>
      </div>
    </Link>
  )
}
