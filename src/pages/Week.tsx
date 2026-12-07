import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { RecipePicker } from '../components/RecipePicker'
import { useRecipes } from '../data/recipes'
import { planRecipe, sendWeekToShopping, unplan, useWeek } from '../data/week'
import { partsQuery } from '../domain/servings'
import {
  addDays,
  dayLabel,
  EMPTY_WEEK,
  isDate,
  localDate,
  MEAL_LABELS,
  MEALS,
  slotsAt,
  weekDays,
  weekStart,
  weekTitle,
  type Meal,
} from '../domain/week'
import './Week.css'

type Sent = { count: number } | null

/** « mardi 8 soir », pour les libellés d'accessibilité. */
const where = (date: string, meal: Meal) => `${dayLabel(date).toLocaleLowerCase('fr')} ${meal}`

/** Onglet Semaine : midis et soirs du lundi au dimanche, envoyés d'un geste aux Courses. */
export function Week() {
  const recipes = useRecipes()
  const week = useWeek()
  const [params, setParams] = useSearchParams()
  // Lu à l'ouverture de l'onglet : chaque visite repart du bon jour.
  const [today] = useState(() => localDate(new Date()))
  const asked = params.get('du')
  const start = weekStart(isDate(asked) ? asked : today)
  const [picking, setPicking] = useState<{ date: string; meal: Meal } | null>(null)
  const [sent, setSent] = useState<Sent>(null)

  const goTo = (date: string) => {
    setParams({ du: date }, { replace: true })
    setPicking(null)
    setSent(null)
  }

  const byId = new Map((recipes ?? []).map((r) => [r.id, r]))
  const state = week ?? EMPTY_WEEK

  return (
    <main className="page week">
      <header className="week__head">
        <button type="button" className="week__arrow" aria-label="Semaine précédente" onClick={() => goTo(addDays(start, -7))}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 className="page-title week__title">{weekTitle(start)}</h1>
        <button type="button" className="week__arrow" aria-label="Semaine suivante" onClick={() => goTo(addDays(start, 7))}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </header>

      <div className="week__days">
        {weekDays(start).map((date) => {
          const isToday = date === today
          return (
            <section
              key={date}
              className={`week__day${isToday ? ' week__day--today' : ''}${date < today ? ' week__day--past' : ''}`}
              aria-label={dayLabel(date)}
              aria-current={isToday ? 'date' : undefined}
            >
              <div className="week__day-head">
                <h2>{dayLabel(date)}</h2>
                {isToday && <span className="week__today">Aujourd’hui</span>}
              </div>
              {MEALS.map((meal) => {
                const items = slotsAt(state, date, meal, byId)
                const open = picking?.date === date && picking.meal === meal
                return (
                  <div key={meal} className="week__meal">
                    <div className="week__meal-row">
                      <span className="week__meal-label">{MEAL_LABELS[meal]}</span>
                      <ul className="week__slots">
                        {items.map(({ slot, recipe }) => (
                          <li key={slot.id}>
                            <Link to={`/recette/${recipe.id}${partsQuery(slot.servings, recipe.servings)}`}>
                              {recipe.name} · {slot.servings} part{slot.servings > 1 ? 's' : ''}
                            </Link>
                            {recipe.status === 'a-tester' && <span className="week__catalogue">(Catalogue)</span>}
                            <button
                              type="button"
                              className="week__remove"
                              aria-label={`Retirer ${recipe.name} de ${where(date, meal)}`}
                              onClick={() => unplan(slot.id)}
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        className="week__add"
                        aria-label={`Ajouter une recette à ${where(date, meal)}`}
                        aria-expanded={open}
                        onClick={() => {
                          setPicking(open ? null : { date, meal })
                          setSent(null)
                        }}
                      >
                        +
                      </button>
                    </div>
                    {open && (
                      <RecipePicker
                        title={`Choisir une recette pour ${where(date, meal)}`}
                        onCancel={() => setPicking(null)}
                        onPick={async (recipe, servings) => {
                          setPicking(null)
                          await planRecipe({ date, meal, recipeId: recipe.id, servings })
                        }}
                      />
                    )}
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>

      <div className="week__send">
        <button
          type="button"
          className="button-primary"
          onClick={async () => setSent({ count: await sendWeekToShopping(start, today) })}
        >
          Envoyer la semaine aux courses
        </button>
        <p role="status" className="week__sent">
          {sent &&
            (sent.count === 0 ? (
              'Aucune recette à venir cette semaine.'
            ) : (
              <>
                <span>{sent.count === 1 ? '1 recette envoyée aux courses.' : `${sent.count} recettes envoyées aux courses.`}</span>{' '}
                <Link to="/courses">Voir la liste</Link>
              </>
            ))}
        </p>
      </div>
    </main>
  )
}
