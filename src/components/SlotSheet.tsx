import { useState } from 'react'
import { Link } from 'react-router-dom'
import { changeServings, unplan } from '../data/week'
import { partsQuery } from '../domain/servings'
import type { Recipe } from '../domain/types'
import { dayLabel, type PlannedSlot } from '../domain/week'
import { BottomSheet } from './BottomSheet'
import { RecipeThumb } from './RecipeThumb'
import { ServingsStepper } from './ServingsStepper'
import './SlotSheet.css'

/** Détail d'un plat de la Semaine : ses parts, sa fiche, son retrait. */
export function SlotSheet({
  slot,
  recipe,
  onClose,
  onRemoved,
  onEditIngredients,
}: {
  slot: PlannedSlot
  recipe: Recipe
  onClose: () => void
  onRemoved: () => void
  /** Changer les ingrédients de ce repas seulement (la recette ne bouge pas). */
  onEditIngredients: () => void
}) {
  // Parts tenues ici : deux appuis rapides comptent tous les deux, sans attendre la relecture de la base.
  const [count, setCount] = useState(slot.servings)
  const where = `${dayLabel(slot.date).toLocaleLowerCase('fr')} ${slot.meal}`
  const title = (
    <span className="slot-sheet__head">
      <RecipeThumb recipe={recipe} size={64} />
      <span>
        <span className="slot-sheet__name">{recipe.name}</span>
        <span className="slot-sheet__when">
          {dayLabel(slot.date)} · {slot.meal}
        </span>
      </span>
    </span>
  )

  return (
    <BottomSheet label={`${recipe.name}, ${where}`} title={title} onClose={onClose}>
      <div className="slot-sheet__row">
        <span>Parts</span>
        <ServingsStepper
          value={count}
          onChange={(n) => {
            setCount(n)
            void changeServings(slot.id, n)
          }}
        />
      </div>
      <div className="slot-sheet__row">
        <Link to={`/recette/${recipe.id}${partsQuery(count, recipe.servings)}`} className="slot-sheet__open">
          Ouvrir la recette
        </Link>
      </div>
      <div className="slot-sheet__row">
        <button type="button" className="slot-sheet__open" onClick={onEditIngredients}>
          Modifier les ingrédients
        </button>
      </div>
      <div className="slot-sheet__row">
        <button
          type="button"
          className="slot-sheet__remove"
          onClick={async () => {
            await unplan(slot.id)
            onRemoved()
          }}
        >
          Retirer de {where}
        </button>
      </div>
    </BottomSheet>
  )
}
