import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { RecipePicker } from '../components/RecipePicker'
import { RecipeThumb } from '../components/RecipeThumb'
import { SlotSheet } from '../components/SlotSheet'
import { useRecipes } from '../data/recipes'
import { useToday } from '../hooks/useToday'
import { sendWeekToShopping, useWeek } from '../data/week'
import {
  addDays,
  courseOf,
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
  type Course,
  type Meal,
} from '../domain/week'
import './Week.css'

type Sent = { count: number } | null

const addId = (date: string, meal: Meal) => `semaine-ajout-${date}-${meal}`
const dishId = (slotId: string) => `semaine-plat-${slotId}`

/** « mardi 8 soir », pour les libellés d'accessibilité. */
const where = (date: string, meal: Meal) => `${dayLabel(date).toLocaleLowerCase('fr')} ${meal}`

const parts = (n: number) => `${n} part${n > 1 ? 's' : ''}`

const COURSE_CLASS: Record<Course, string> = { Apéro: 'apero', Entrée: 'entree', Plat: 'plat', Dessert: 'dessert' }
const courseClass = (course: Course | null) => (course ? COURSE_CLASS[course] : 'autre')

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
  const [detail, setDetail] = useState<string | null>(null)

  // Autre semaine affichée (flèches, onglet du bas, nouveau jour) : message et panneaux en cours n'ont plus cours.
  const [shown, setShown] = useState(start)
  if (shown !== start) {
    setShown(start)
    setPicking(null)
    setDetail(null)
    setSent(null)
  }

  const goTo = (date: string) => setParams({ du: date }, { replace: true })

  /** Ferme le choix de recette et rend le focus à son « + ». */
  const closePicker = () => {
    const target = picking && addId(picking.date, picking.meal)
    setPicking(null)
    // Après le rendu : tant que le panneau est ouvert, la page derrière est inerte.
    if (target) setTimeout(() =>document.getElementById(target)?.focus())
  }

  const byId = new Map((recipes ?? []).map((r) => [r.id, r]))
  const state = week ?? EMPTY_WEEK

  // Le détail suit le créneau en direct (parts changées) ; il se ferme si le créneau disparaît.
  const detailSlot = detail ? state.slots.find((s) => s.id === detail && !s.deletedAt) : undefined
  const detailRecipe = detailSlot ? byId.get(detailSlot.recipeId) : undefined
  const shownDetail = detailSlot && detailRecipe && !detailRecipe.deletedAt ? { slot: detailSlot, recipe: detailRecipe } : null

  /** Ferme le détail et rend le focus à l'élément donné (le plat, ou l'ajout du repas s'il a été retiré). */
  const closeDetail = (focusId: string) => {
    setDetail(null)
    // Après le rendu : le plat retiré disparaît, l'ajout du repas reste.
    setTimeout(() =>document.getElementById(focusId)?.focus())
  }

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
                  <div key={meal} className={`week__meal week__meal--${meal}`}>
                    <div className="week__meal-head">
                      <span className="week__meal-label">{MEAL_LABELS[meal]}</span>
                      {/* Au-delà de 3 semaines, un créneau serait effacé aussitôt : pas d'ajout. */}
                      {date >= oldest && (
                        <button
                          type="button"
                          id={addId(date, meal)}
                          className="week__add"
                          aria-label={`Ajouter une recette à ${where(date, meal)}`}
                          aria-expanded={open}
                          onClick={() => {
                            setPicking({ date, meal })
                            setSent(null)
                          }}
                        >
                          + Ajouter
                        </button>
                      )}
                    </div>
                    {items.length === 0 ? (
                      <p className="week__empty">Rien de prévu</p>
                    ) : (
                      <ul className="week__dishes">
                        {items.map(({ slot, recipe }) => {
                          const course = courseOf(recipe)
                          const kind = [course, recipe.status === 'a-tester' ? 'Catalogue' : null].filter(Boolean).join(' · ')
                          return (
                            <li key={slot.id}>
                              <button
                                type="button"
                                id={dishId(slot.id)}
                                className="week__dish"
                                aria-label={`${recipe.name}, ${parts(slot.servings)}`}
                                onClick={() => {
                                  setDetail(slot.id)
                                  setSent(null)
                                }}
                              >
                                <RecipeThumb recipe={recipe} size={54} />
                                <span className="week__dish-text">
                                  <span className="week__dish-name">{recipe.name}</span>
                                  {kind && <span className={`week__course week__course--${courseClass(course)}`}>{kind}</span>}
                                </span>
                                <span className="week__parts">{parts(slot.servings)}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>

      {picking && <RecipePicker date={picking.date} meal={picking.meal} onClose={closePicker} />}
      {shownDetail && (
        <SlotSheet
          slot={shownDetail.slot}
          recipe={shownDetail.recipe}
          onClose={() => closeDetail(dishId(shownDetail.slot.id))}
          onRemoved={() => closeDetail(addId(shownDetail.slot.date, shownDetail.slot.meal))}
        />
      )}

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
