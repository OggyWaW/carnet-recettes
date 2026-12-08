import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { saveMealChange } from '../data/meal'
import { mealRecipe, portionValues, type MealChange } from '../domain/meal'
import type { MealTarget } from '../domain/mealChange'
import { formatKcal } from '../domain/trackingFormat'
import type { Food, IngredientLine, Recipe } from '../domain/types'
import { useFoods } from '../hooks/useFoods'
import { useToday } from '../hooks/useToday'
import { BottomSheet } from './BottomSheet'
import { IngredientAdder } from './form/IngredientAdder'
import { IngredientRow } from './form/IngredientRow'
import './MealSheet.css'

const NO_FOODS = new Map<string, Food>()
const shortLabel = (food: Food) => food.name.split(',')[0].trim()

/**
 * Un repas tiré d'une recette : voir la recette, changer ses ingrédients pour ce repas seulement,
 * ou revenir à la recette. La recette du carnet ne change jamais.
 */
export function MealSheet({
  target,
  recipe,
  change,
  editOnly = false,
  onClose,
}: {
  target: MealTarget
  /** La recette du carnet. */
  recipe: Recipe
  /** Modification déjà enregistrée pour ce repas. */
  change?: MealChange
  /** Ouvre directement la liste des ingrédients. */
  editOnly?: boolean
  onClose: () => void
}) {
  const today = useToday()
  const [editing, setEditing] = useState(editOnly)

  async function goBack() {
    await saveMealChange(target, null, today)
    onClose()
  }

  if (editing) return <IngredientsEditor target={target} recipe={recipe} change={change} today={today} onClose={onClose} />

  return (
    <BottomSheet label={recipe.name} title={recipe.name} onClose={onClose}>
      <div className="meal-sheet__menu">
        <Link to={`/recette/${recipe.id}`} className="button-secondary">
          Voir la recette
        </Link>
        <button type="button" className="button-primary" onClick={() => setEditing(true)}>
          Modifier les ingrédients
        </button>
        {change && (
          <button type="button" className="button-secondary" onClick={goBack}>
            Revenir à la recette
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

function IngredientsEditor({
  target,
  recipe,
  change,
  today,
  onClose,
}: {
  target: MealTarget
  recipe: Recipe
  change?: MealChange
  today: string
  onClose: () => void
}) {
  const loaded = useFoods()
  const foods = loaded ?? NO_FOODS
  const list = useMemo(() => [...foods.values()], [foods])
  const baseServings = change?.baseServings ?? recipe.servings
  const [draft, setDraft] = useState<IngredientLine[]>(() => (change?.ingredients ?? recipe.ingredients).map((l) => ({ ...l })))

  const add = (line: Omit<IngredientLine, 'id'>) => setDraft([...draft, { id: crypto.randomUUID(), ...line }])
  const kept = draft.filter((l) => l.label.trim() !== '').map((l) => ({ ...l, label: l.label.trim() }))
  const live = loaded ? portionValues(mealRecipe(recipe, { ingredients: kept, baseServings }), foods) : undefined

  async function save() {
    await saveMealChange(target, { ingredients: kept, baseServings }, today)
    onClose()
  }

  return (
    <BottomSheet
      label={`Ingrédients : ${recipe.name}`}
      title={recipe.name}
      tall
      onClose={onClose}
      footer={
        <div className="meal-sheet__footer">
          <p role="status" className="meal-sheet__kcal">
            {live ? `${live.incomplete ? '≈ ' : ''}${formatKcal(live.values.kcal)} kcal la part` : ''}
          </p>
          <button type="button" className="button-primary" onClick={save}>
            Enregistrer
          </button>
        </div>
      }
    >
      <p className="meal-sheet__hint">
        Pour la recette entière ({baseServings} part{baseServings > 1 ? 's' : ''}). Seul ce repas change : la recette de ton carnet reste la même.
      </p>
      <div className="meal-sheet__rows">
        {draft.map((line, i) => (
          <IngredientRow
            key={line.id}
            line={line}
            food={line.ciqualCode ? foods.get(line.ciqualCode) : undefined}
            foodsLoaded={loaded !== undefined}
            onChange={(l) => setDraft(draft.map((d, k) => (k === i ? l : d)))}
            onRemove={() => setDraft(draft.filter((_, k) => k !== i))}
          />
        ))}
      </div>
      <IngredientAdder
        foods={list}
        onPickFood={(food) => add({ label: shortLabel(food), quantity: 100, unit: 'g', ciqualCode: food.code })}
        onPickFree={(label) => add({ label, quantity: 1, unit: 'piece' })}
      />
    </BottomSheet>
  )
}
