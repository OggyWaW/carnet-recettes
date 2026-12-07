import { Link } from 'react-router-dom'
import { computeNutrition } from '../domain/nutrition'
import { formatDuration, totalMinutes } from '../domain/time'
import type { Food, Recipe } from '../domain/types'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { StatusBadge } from './StatusBadge'
import './RecipeCard.css'

const PLACEHOLDER_COLORS = ['#E8C77A', '#D98C6A', '#EDB25A', '#B89272', '#A9C98A', '#9CC0B0']

function placeholderColor(name: string): string {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PLACEHOLDER_COLORS[h % PLACEHOLDER_COLORS.length]
}

export function RecipeCard({ recipe, foods }: { recipe: Recipe; foods?: Map<string, Food> }) {
  const photoUrl = usePhotoUrl(recipe.photoId)
  const nutrition = foods ? computeNutrition(recipe, foods) : undefined
  const kcal = nutrition && nutrition.total.kcal > 0 ? Math.round(nutrition.perServing.kcal) : undefined

  return (
    <Link to={`/recette/${recipe.id}`} className="recipe-card">
      {photoUrl ? (
        <img className="recipe-card__photo" src={photoUrl} alt="" />
      ) : (
        <div className="recipe-card__photo" style={{ background: placeholderColor(recipe.name) }} aria-hidden="true" />
      )}
      <div className="recipe-card__body">
        <span className="recipe-card__name">{recipe.name || 'Sans nom'}</span>
        <StatusBadge status={recipe.status} />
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
