import { useRef, useState } from 'react'
import { useRecipes } from '../data/recipes'
import { planRecipe, useWeek } from '../data/week'
import type { Recipe } from '../domain/types'
import {
  addDays,
  EMPTY_WEEK,
  localDate,
  MEAL_LABELS,
  MEALS,
  mealSummary,
  slotsAt,
  weekDays,
  weekStart,
  weekTitle,
  type Meal,
} from '../domain/week'
import { BottomSheet } from './BottomSheet'
import { ServingsStepper } from './ServingsStepper'
import './PlanPanel.css'

const fr = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', options)

/** « mercredi 9 » */
const dayName = (date: string) => fr(date, { weekday: 'long', day: 'numeric' })

const parts = (n: number) => `${n} part${n > 1 ? 's' : ''}`

/** Planifier une recette : la semaine en grille, ce qui est déjà prévu, les parts. */
export function PlanPanel({
  recipe,
  servings,
  onDone,
  onCancel,
}: {
  recipe: Recipe
  servings: number
  onDone: (date: string, meal: Meal, servings: number) => void
  onCancel: () => void
}) {
  const [today] = useState(() => localDate(new Date()))
  const first = weekStart(today)
  const [start, setStart] = useState(first)
  const [chosen, setChosen] = useState<{ date: string; meal: Meal } | null>(null)
  const [count, setCount] = useState(servings)
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const week = useWeek() ?? EMPTY_WEEK
  const byId = new Map((useRecipes() ?? []).map((r) => [r.id, r]))
  const days = weekDays(start)
  const last = addDays(first, 7)

  return (
    <BottomSheet label={`Planifier ${recipe.name}`} title={`Planifier ${recipe.name}`} onClose={onCancel}>
      <div className="plan-panel__nav">
        <button type="button" aria-label="Semaine précédente" disabled={start <= first} onClick={() => setStart(addDays(start, -7))}>
          ‹
        </button>
        <span>{weekTitle(start)}</span>
        <button type="button" aria-label="Semaine suivante" disabled={start >= last} onClick={() => setStart(addDays(start, 7))}>
          ›
        </button>
      </div>

      <div className="plan-panel__grid" role="group" aria-label="Repas de la semaine">
        <span />
        {days.map((d) => (
          <span key={d} className={`plan-panel__day${d === today ? ' plan-panel__day--today' : ''}`} aria-hidden="true">
            {fr(d, { weekday: 'short' }).replace('.', '')}
            <b>{fr(d, { day: 'numeric' })}</b>
          </span>
        ))}
        {MEALS.map((meal) => [
          <span key={meal} className="plan-panel__meal">
            {MEAL_LABELS[meal]}
          </span>,
          ...days.map((d) => {
            const summary = mealSummary(slotsAt(week, d, meal, byId))
            const picked = chosen?.date === d && chosen.meal === meal
            const label = `${dayName(d)} ${meal}${summary ? `, déjà : ${summary.name}${summary.more ? ` +${summary.more}` : ''}` : ''}`
            return (
              <button
                key={`${d}-${meal}`}
                type="button"
                className={`plan-panel__cell${summary ? ' plan-panel__cell--taken' : ''}`}
                aria-label={label}
                aria-pressed={picked}
                disabled={d < today}
                onClick={() => setChosen({ date: d, meal })}
              >
                {picked ? (
                  <span className="plan-panel__check">✓</span>
                ) : (
                  summary && (
                    <>
                      <span className="plan-panel__taken">{summary.name}</span>
                      {summary.more > 0 && <span className="plan-panel__more">+{summary.more}</span>}
                    </>
                  )
                )}
              </button>
            )
          }),
        ])}
      </div>

      <div className="plan-panel__parts">
        <span>Parts</span>
        <ServingsStepper value={count} onChange={setCount} />
      </div>

      <button
        type="button"
        className="button-primary plan-panel__go"
        disabled={!chosen || saving}
        onClick={async () => {
          // Garde synchrone : un double appui rapide ne planifie qu'une fois.
          if (!chosen || busy.current) return
          busy.current = true
          setSaving(true)
          await planRecipe({ date: chosen.date, meal: chosen.meal, recipeId: recipe.id, servings: count })
          onDone(chosen.date, chosen.meal, count)
        }}
      >
        {chosen ? `Planifier ${dayName(chosen.date)} ${chosen.meal} · ${parts(count)}` : 'Choisis un repas'}
      </button>
    </BottomSheet>
  )
}
