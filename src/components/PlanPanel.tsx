import { useId, useState } from 'react'
import { planRecipe } from '../data/week'
import type { Recipe } from '../domain/types'
import { addDays, localDate, longDayLabel, MEAL_LABELS, MEALS, weekStart, type Meal } from '../domain/week'
import '../pages/RecipeEdit.css' // .segmented
import './PlanPanel.css'

/** Jours proposés : d'aujourd'hui au dimanche de la semaine suivante. */
function planDays(today: string): string[] {
  const last = addDays(weekStart(today), 13)
  const days: string[] = []
  for (let d = today; d <= last; d = addDays(d, 1)) days.push(d)
  return days
}

/** Choix du jour et du repas pour placer la recette dans la Semaine, avec les parts de la fiche. */
export function PlanPanel({
  recipe,
  servings,
  onDone,
  onCancel,
}: {
  recipe: Recipe
  servings: number
  onDone: (date: string, meal: Meal) => void
  onCancel: () => void
}) {
  const id = useId()
  const [days] = useState(() => planDays(localDate(new Date())))
  const [date, setDate] = useState(days[0])
  const [meal, setMeal] = useState<Meal>('soir')

  return (
    <div
      className="plan-panel"
      role="dialog"
      aria-label={`Planifier ${recipe.name}`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel()
      }}
    >
      <label htmlFor={`${id}-day`} className="plan-panel__label">
        Jour
      </label>
      {/* Le panneau s'ouvre sur un geste : le choix du jour est la première question. */}
      <select id={`${id}-day`} value={date} autoFocus onChange={(e) => setDate(e.target.value)}>
        {days.map((d) => (
          <option key={d} value={d}>
            {longDayLabel(d)}
          </option>
        ))}
      </select>
      <div className="segmented" role="group" aria-label="Repas">
        {MEALS.map((m) => (
          <button key={m} type="button" aria-pressed={meal === m} onClick={() => setMeal(m)}>
            {MEAL_LABELS[m]}
          </button>
        ))}
      </div>
      <div className="plan-panel__actions">
        <button
          type="button"
          className="button-primary"
          onClick={async () => {
            await planRecipe({ date, meal, recipeId: recipe.id, servings })
            onDone(date, meal)
          }}
        >
          Planifier pour {servings} part{servings > 1 ? 's' : ''}
        </button>
        <button type="button" className="button-secondary" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </div>
  )
}
