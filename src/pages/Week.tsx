import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { RecipePicker } from '../components/RecipePicker'
import { useRecipes } from '../data/recipes'
import { useToday } from '../hooks/useToday'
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
  RETENTION_DAYS,
  slotsAt,
  weekDays,
  weekStart,
  weekTitle,
  type Meal,
} from '../domain/week'
import './Week.css'

type Sent = { count: number } | null

const addId = (date: string, meal: Meal) => `semaine-ajout-${date}-${meal}`

/** « mardi 8 soir », pour les libellés d'accessibilité. */
const where = (date: string, meal: Meal) => `${dayLabel(date).toLocaleLowerCase('fr')} ${meal}`

/** Onglet Semaine : midis et soirs du lundi au dimanche, envoyés d'un geste aux Courses. */
export function Week() {
  const recipes = useRecipes()
  const week = useWeek()
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const asked = params.get('du')
  const start = weekStart(isDate(asked) ? asked : today)
  const oldest = addDays(today, -RETENTION_DAYS)
  const [picking, setPicking] = useState<{ date: string; meal: Meal } | null>(null)
  const [sent, setSent] = useState<Sent>(null)

  // Autre semaine affichée (flèches, onglet du bas, nouveau jour) : message et choix en cours n'ont plus cours.
  const [shown, setShown] = useState(start)
  if (shown !== start) {
    setShown(start)
    setPicking(null)
    setSent(null)
  }

  const goTo = (date: string) => setParams({ du: date }, { replace: true })

  /** Ferme le choix de recette et rend le focus à son « + ». */
  const closePicker = () => {
    // Le « + » reste affiché : lui donner le focus tout de suite, avant que le panneau disparaisse avec le sien.
    if (picking) document.getElementById(addId(picking.date, picking.meal))?.focus()
    setPicking(null)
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
                              onClick={() => {
                                setSent(null)
                                void unplan(slot.id)
                              }}
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                      {/* Au-delà de 3 semaines, un créneau serait effacé aussitôt : pas de « + ». */}
                      {date >= oldest && (
                        <button
                          type="button"
                          id={addId(date, meal)}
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
                      )}
                    </div>
                    {open && (
                      <RecipePicker
                        title={`Choisir une recette pour ${where(date, meal)}`}
                        onCancel={closePicker}
                        onPick={async (recipe, servings) => {
                          closePicker()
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
          // Jour relu au moment du geste : une page ouverte hier n'envoie pas les repas déjà passés.
          onClick={async () => setSent({ count: await sendWeekToShopping(start, localDate(new Date())) })}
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
