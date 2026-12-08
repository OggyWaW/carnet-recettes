import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ProfileButton } from '../components/ProfileButton'
import { RecipePicker } from '../components/RecipePicker'
import { RecipeTile } from '../components/RecipeTile'
import { MealSheet } from '../components/MealSheet'
import { SlotSheet } from '../components/SlotSheet'
import { mealChangeOf } from '../domain/meal'
import { useRecipes } from '../data/recipes'
import { sendWeekToShopping, useWeek } from '../data/week'
import type { Recipe } from '../domain/types'
import {
  addDays,
  courseOf,
  dayLabel,
  EMPTY_WEEK,
  isDate,
  localDate,
  MEALS,
  RETENTION_DAYS,
  rangeTitle,
  slotsAt,
  weekDays,
  WINDOW_DAYS,
  type Course,
  type Meal,
  type PlannedSlot,
} from '../domain/week'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { useToday } from '../hooks/useToday'
import './Week.css'

type Sent = { count: number } | null

const addId = (date: string, meal: Meal) => `semaine-ajout-${date}-${meal}`
const dishId = (slotId: string) => `semaine-plat-${slotId}`

/** « mardi 8 soir », pour les libellés d'accessibilité. */
const where = (date: string, meal: Meal) => `${dayLabel(date).toLocaleLowerCase('fr')} ${meal}`

const parts = (n: number) => `${n} part${n > 1 ? 's' : ''}`

const COURSE_CLASS: Record<Course, string> = { Apéro: 'apero', Entrée: 'entree', Plat: 'plat', Dessert: 'dessert' }
const courseClass = (course: Course | null) => (course ? COURSE_CLASS[course] : 'autre')

/** « mar 8 », ou « Auj. 8 » pour aujourd'hui. */
function pillLabel(date: string, today: string): string {
  const [weekday, day] = dayLabel(date).split(' ')
  return date === today ? `Auj. ${day}` : `${weekday.slice(0, 3).toLocaleLowerCase('fr')} ${day}`
}

const SUN = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)
const MOON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
  </svg>
)

/** Bandeau du repas : la photo du plat principal, sinon sa tuile à initiale. */
function MealBanner({ recipe }: { recipe: Recipe }) {
  const url = usePhotoUrl(recipe.photoId)
  return <span className="week__banner">{url ? <img src={url} alt="" /> : <RecipeTile id={recipe.id} name={recipe.name} />}</span>
}

/** Onglet Semaine : un calendrier de 10 jours, midi et soir, qu'on fait défiler de côté. */
export function Week() {
  const recipes = useRecipes()
  const week = useWeek()
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const asked = params.get('du')
  const start = isDate(asked) ? asked : today
  const oldest = addDays(today, -RETENTION_DAYS)
  const [picking, setPicking] = useState<{ date: string; meal: Meal } | null>(null)
  const [sent, setSent] = useState<Sent>(null)
  const [detail, setDetail] = useState<string | null>(null)
  const [editingIngredients, setEditingIngredients] = useState(false)

  // Autres jours affichés (flèches, onglet du bas, nouveau jour) : message et panneaux en cours n'ont plus cours.
  const [shown, setShown] = useState(start)
  if (shown !== start) {
    setShown(start)
    setPicking(null)
    setDetail(null)
    setSent(null)
  }

  const goTo = (date: string) => setParams(date === today ? {} : { du: date }, { replace: true })

  /** Rend le focus à un élément de la page, une fois le panneau fermé (la page est inerte tant qu'il est ouvert). */
  const focusLater = (id: string) => setTimeout(() => document.getElementById(id)?.focus())

  // Après un retrait, la carte disparaît à la relecture du planning : le focus va au bouton d'ajout qui la remplace.
  const refocus = useRef<{ id: string; gone: string } | null>(null)
  useEffect(() => {
    const target = refocus.current
    if (!target || document.getElementById(target.gone)) return
    document.getElementById(target.id)?.focus()
    refocus.current = null
  })

  const closePicker = () => {
    const target = picking && addId(picking.date, picking.meal)
    setPicking(null)
    if (target) focusLater(target)
  }

  const byId = new Map((recipes ?? []).map((r) => [r.id, r]))
  const state = week ?? EMPTY_WEEK

  // Le détail suit le créneau en direct (parts changées) ; il se ferme si le créneau disparaît.
  const detailSlot = detail ? state.slots.find((s) => s.id === detail && !s.deletedAt) : undefined
  const detailRecipe = detailSlot ? byId.get(detailSlot.recipeId) : undefined
  const shownDetail = detailSlot && detailRecipe && !detailRecipe.deletedAt ? { slot: detailSlot, recipe: detailRecipe } : null

  const closeDetail = (focusId: string) => {
    setDetail(null)
    focusLater(focusId)
  }

  function mealCell(date: string, meal: Meal) {
    const items = slotsAt(state, date, meal, byId)
    const canAdd = date >= oldest
    const add = (label: string, className: string) => (
      <button
        type="button"
        id={addId(date, meal)}
        className={className}
        aria-label={`Ajouter une recette à ${where(date, meal)}`}
        aria-expanded={picking?.date === date && picking.meal === meal}
        onClick={() => {
          setPicking({ date, meal })
          setSent(null)
        }}
      >
        {label}
      </button>
    )

    if (items.length === 0) {
      return (
        <div className={`week__cell week__cell--${meal}`}>
          {canAdd ? add('+ Ajouter', 'week__empty') : <span className="week__empty week__empty--off" />}
        </div>
      )
    }

    const main = items.find((i) => courseOf(i.recipe) === 'Plat') ?? items[0]
    return (
      <div className={`week__cell week__cell--${meal}`}>
        <div className="week__card">
          {/* Le + vit sur la photo : le bandeau ne coûte pas plus de place qu'un bouton sous la liste. */}
          <div className="week__top">
            <MealBanner recipe={main.recipe} />
            {canAdd && add('+', 'week__add')}
          </div>
          <ul className="week__dishes">
            {items.map(({ slot, recipe }: { slot: PlannedSlot; recipe: Recipe }) => {
              const course = courseOf(recipe)
              return (
                <li key={slot.id}>
                  <button
                    type="button"
                    id={dishId(slot.id)}
                    className="week__dish"
                    aria-label={`${recipe.name}${mealChangeOf(slot) ? ' (modifié)' : ''}, ${parts(slot.servings)}`}
                    onClick={() => {
                      setDetail(slot.id)
                      setEditingIngredients(false)
                      setSent(null)
                    }}
                  >
                    <span className="week__dish-name">
                      {recipe.name}
                      {mealChangeOf(slot) && <span className="meal-modified">modifié</span>}
                    </span>
                    <span className={`week__course week__course--${courseClass(course)}`}>
                      {course ? `${course} · ` : ''}
                      {slot.servings} p.
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    )
  }

  return (
    <main className="page week">
      <header className="week__head">
        <div className="week__head-top">
          <h1 className="page-title week__title">Mes repas</h1>
          <ProfileButton />
        </div>
        <div className="week__nav">
          <p className="week__range">{rangeTitle(start)}</p>
          {start !== today && (
            <button type="button" className="week__today-button" onClick={() => goTo(today)}>
              Aujourd’hui
            </button>
          )}
          <button type="button" className="week__arrow" aria-label="Jours précédents" onClick={() => goTo(addDays(start, -WINDOW_DAYS))}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button type="button" className="week__arrow" aria-label="Jours suivants" onClick={() => goTo(addDays(start, WINDOW_DAYS))}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </header>

      <div className="week__scroller">
        <div className="week__grid">
          <div className="week__labels" aria-hidden="true">
            <span className="week__corner" />
            <span className="week__label">
              {SUN}
              Midi
            </span>
            <span className="week__label">
              {MOON}
              Soir
            </span>
          </div>
          {weekDays(start, WINDOW_DAYS).map((date) => {
            const isToday = date === today
            return (
              <section
                key={date}
                className={`week__day${isToday ? ' week__day--today' : ''}${date < today ? ' week__day--past' : ''}`}
                aria-label={dayLabel(date)}
                aria-current={isToday ? 'date' : undefined}
              >
                <h2 className="week__pill">
                  <Link to={`/journee/${date}`} className="week__pill-link">
                    {pillLabel(date, today)}
                  </Link>
                </h2>
                {MEALS.map((meal) => (
                  <div key={meal} className="week__slot">
                    {mealCell(date, meal)}
                  </div>
                ))}
              </section>
            )
          })}
        </div>
      </div>

      {picking && <RecipePicker date={picking.date} meal={picking.meal} onClose={closePicker} />}
      {shownDetail && editingIngredients && (
        <MealSheet
          target={{ slotId: shownDetail.slot.id }}
          recipe={shownDetail.recipe}
          change={mealChangeOf(shownDetail.slot)}
          editOnly
          onClose={() => {
            setEditingIngredients(false)
            closeDetail(dishId(shownDetail.slot.id))
          }}
        />
      )}
      {shownDetail && !editingIngredients && (
        <SlotSheet
          slot={shownDetail.slot}
          recipe={shownDetail.recipe}
          onClose={() => closeDetail(dishId(shownDetail.slot.id))}
          onEditIngredients={() => setEditingIngredients(true)}
          onRemoved={() => {
            refocus.current = { id: addId(shownDetail.slot.date, shownDetail.slot.meal), gone: dishId(shownDetail.slot.id) }
            setDetail(null)
          }}
        />
      )}

      <div className="week__send">
        <button
          type="button"
          className="button-primary"
          // Jour relu au moment du geste : une page ouverte hier n'envoie pas les repas déjà passés.
          onClick={async () => setSent({ count: await sendWeekToShopping(start, localDate(new Date()), WINDOW_DAYS) })}
        >
          Envoyer ces {WINDOW_DAYS} jours aux courses
        </button>
        <p role="status" className="week__sent">
          {sent &&
            (sent.count === 0 ? (
              'Aucune recette à venir sur ces jours.'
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
