import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BottomSheet } from '../components/BottomSheet'
import { FoodEntrySheet } from '../components/FoodEntrySheet'
import { ManualEntrySheet } from '../components/ManualEntrySheet'
import { MealSheet } from '../components/MealSheet'
import { RecipePicker } from '../components/RecipePicker'
import { useRecipes } from '../data/recipes'
import { addRecipeEntry, recentFoodEntries, recentManualEntries, removeEntry, setPortions, useTracking } from '../data/tracking'
import { useWeek } from '../data/week'
import { mealChangeOf } from '../domain/meal'
import type { MealTarget } from '../domain/mealChange'
import {
  dayLines,
  dayTotals,
  EMPTY_TRACKING,
  MOMENT_LABELS,
  MOMENTS,
  PORTION_CHOICES,
  type DayLine,
  type Moment,
} from '../domain/tracking'
import { foodLabel, formatGrams, formatKcal, portionLabel } from '../domain/trackingFormat'
import type { Recipe } from '../domain/types'
import { addDays, EMPTY_WEEK, isDate, longDayLabel } from '../domain/week'
import { useBack } from '../hooks/useBack'
import { useFoods } from '../hooks/useFoods'
import { useToday } from '../hooks/useToday'
import './Day.css'

const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1)

const BACK_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" />
  </svg>
)
const NEXT_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
)

export function Day() {
  const { date } = useParams()
  const back = useBack('/semaine')
  if (!isDate(date ?? null)) {
    return (
      <main className="page day">
        <p>Cette date n’existe pas.</p>
        <Link to="/semaine" className="button-secondary">
          Retour à la semaine
        </Link>
      </main>
    )
  }
  return <DayView key={date} date={date!} onBack={back} />
}

type Sheet =
  | { kind: 'choice' | 'recipe' | 'food'; moment: Moment }
  | { kind: 'manual'; moment: Moment; name?: string; replaceId?: string }
  | { kind: 'edit'; id: string }
  | { kind: 'meal'; line: DayLine }

function DayView({ date, onBack }: { date: string; onBack: () => void }) {
  const today = useToday()
  const tracking = useTracking()
  const week = useWeek()
  const recipes = useRecipes()
  const foods = useFoods()
  const [sheet, setSheet] = useState<Sheet | null>(null)

  const state = tracking ?? EMPTY_TRACKING
  const byId = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const lines = dayLines(state, week ?? EMPTY_WEEK, date, byId, foods)
  const totals = dayTotals(lines)
  const future = date > today
  const loading = tracking === undefined || week === undefined || recipes === undefined

  function pickRecipe(moment: Moment) {
    return (recipe: Recipe) => addRecipeEntry({ date, moment, recipeId: recipe.id, name: recipe.name })
  }

  const editing = sheet?.kind === 'edit' ? state.entries.find((e) => e.id === sheet.id) : undefined

  /** Le repas à modifier : son créneau s'il existe encore, sinon sa ligne de journal. */
  function mealOf(line: DayLine): { target: MealTarget; recipe: Recipe; change: ReturnType<typeof mealChangeOf> } | undefined {
    const recipe = line.recipeId ? byId.get(line.recipeId) : undefined
    if (!recipe || recipe.deletedAt) return undefined
    const slot = line.slotId ? week?.slots.find((s) => s.id === line.slotId && !s.deletedAt) : undefined
    if (slot) return { target: { slotId: slot.id }, recipe, change: mealChangeOf(slot) }
    const entry = state.entries.find((e) => e.id === line.id)
    return { target: { entryId: line.id }, recipe, change: mealChangeOf(entry) }
  }
  const meal = sheet?.kind === 'meal' ? mealOf(sheet.line) : undefined

  return (
    <main className="page day" aria-busy={loading}>
      <header className="day__head">
        <button type="button" className="day__round" aria-label="Retour" onClick={onBack}>
          {BACK_ICON}
        </button>
        <div className="day__nav">
          <Link to={`/journee/${addDays(date, -1)}`} replace className="day__round" aria-label="Jour précédent">
            {BACK_ICON}
          </Link>
          <Link to={`/journee/${addDays(date, 1)}`} replace className="day__round" aria-label="Jour suivant">
            {NEXT_ICON}
          </Link>
        </div>
      </header>
      <h1 className="page-title day__title">{capitalize(longDayLabel(date))}</h1>
      <p className="day__total" data-testid="day-total">
        {totals.approx && '≈ '}
        <strong>{formatKcal(totals.kcal)} kcal</strong>
        {future && <span className="day__planned"> prévu</span>}
      </p>
      <p className="day__macros">
        P {formatGrams(totals.protein)} g · G {formatGrams(totals.carbs)} g · L {formatGrams(totals.fat)} g
      </p>

      {MOMENTS.map((moment) => {
        const ofMoment = lines.filter((l) => l.moment === moment)
        return (
          <section key={moment} className="day__moment" aria-labelledby={`moment-${moment}`}>
            <div className="day__moment-head">
              <h2 id={`moment-${moment}`}>{MOMENT_LABELS[moment]}</h2>
              <button
                type="button"
                className="day__add"
                aria-label={`Ajouter : ${MOMENT_LABELS[moment]}`}
                onClick={() => setSheet({ kind: 'choice', moment })}
              >
                +
              </button>
            </div>
            {ofMoment.length === 0 ? (
              <p className="day__empty">Rien de noté</p>
            ) : (
              <ul className="day__lines">
                {ofMoment.map((line) => (
                  <Line
                    key={line.id}
                    line={line}
                    date={date}
                    onEdit={() => setSheet({ kind: 'edit', id: line.id })}
                    onMeal={mealOf(line) ? () => setSheet({ kind: 'meal', line }) : undefined}
                  />
                ))}
              </ul>
            )}
          </section>
        )
      })}

      {sheet?.kind === 'choice' && (
        <BottomSheet label={`Ajouter : ${MOMENT_LABELS[sheet.moment]}`} title={MOMENT_LABELS[sheet.moment]} onClose={() => setSheet(null)}>
          <div className="day__choice">
            <button type="button" className="button-primary" onClick={() => setSheet({ kind: 'recipe', moment: sheet.moment })}>
              Une recette
            </button>
            <button type="button" className="button-secondary" onClick={() => setSheet({ kind: 'food', moment: sheet.moment })}>
              Un aliment
            </button>
            <button type="button" className="button-secondary" onClick={() => setSheet({ kind: 'manual', moment: sheet.moment })}>
              Saisir à la main
            </button>
          </div>
        </BottomSheet>
      )}
      {sheet?.kind === 'recipe' && (
        <RecipePicker
          date={date}
          meal={sheet.moment === 'soir' ? 'soir' : 'midi'}
          label={MOMENT_LABELS[sheet.moment].toLocaleLowerCase('fr')}
          onPick={pickRecipe(sheet.moment)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'food' && (
        <FoodEntrySheet
          date={date}
          moment={sheet.moment}
          recents={recentFoodEntries(state)}
          onClose={() => setSheet(null)}
          onManual={(name) => setSheet({ kind: 'manual', moment: sheet.moment, name })}
        />
      )}
      {sheet?.kind === 'manual' && (
        <ManualEntrySheet
          date={date}
          moment={sheet.moment}
          initialName={sheet.name}
          replaceId={sheet.replaceId}
          recents={recentManualEntries(state)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'edit' && editing?.food && (
        <FoodEntrySheet
          date={date}
          moment={editing.moment}
          entry={editing}
          onClose={() => setSheet(null)}
          onManual={(name) => setSheet({ kind: 'manual', moment: editing.moment, name, replaceId: editing.id })}
        />
      )}
      {meal && <MealSheet target={meal.target} recipe={meal.recipe} change={meal.change} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'edit' && editing && !editing.food && (
        <ManualEntrySheet date={date} moment={editing.moment} entry={editing} onClose={() => setSheet(null)} />
      )}
    </main>
  )
}

function Line({ line, date, onEdit, onMeal }: { line: DayLine; date: string; onEdit: () => void; onMeal?: () => void }) {
  const eaten = line.portions > 0
  const kcal = line.kcal === undefined ? '? kcal' : `${line.incomplete ? '≈ ' : ''}${formatKcal(line.kcal)} kcal`
  return (
    <li className={`day__line${eaten ? '' : ' day__line--skipped'}`}>
      {line.manual ? (
        <button type="button" className="day__name day__name--button" onClick={onEdit}>
          {line.food ? foodLabel(line.name, line.food) : line.name}
        </button>
      ) : onMeal ? (
        <span className="day__name">
          <button type="button" className="day__name--button" onClick={onMeal}>
            {line.name}
          </button>
          {line.modified && <span className="meal-modified">modifié</span>}
        </span>
      ) : (
        <span className="day__name">{line.name}</span>
      )}
      {!line.manual && (
        <select
          className="day__portions"
          aria-label={`Ma part : ${line.name}`}
          value={line.portions}
          onChange={(e) => void setPortions(line, date, Number(e.target.value))}
        >
          {PORTION_CHOICES.map((p) => (
            <option key={p} value={p}>
              {portionLabel(p)}
            </option>
          ))}
        </select>
      )}
      {/* À 0 part, le sélecteur dit déjà « pas mangé ». */}
      <span className="day__kcal">{eaten && kcal}</span>
      {!line.manual && !line.slotId && (
        <button type="button" className="day__remove" aria-label={`Retirer ${line.name}`} onClick={() => void removeEntry(line.id)}>
          ×
        </button>
      )}
    </li>
  )
}
