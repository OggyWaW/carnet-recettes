import { useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { MacroPanel } from '../components/MacroPanel'
import { PlanPanel } from '../components/PlanPanel'
import { addDays, localDate, longDayLabel, WINDOW_DAYS, type Meal } from '../domain/week'
import { RecipeTile } from '../components/RecipeTile'
import { ServingsStepper } from '../components/ServingsStepper'
import { ShareButton } from '../components/ShareButton'
import { StatusBadge } from '../components/StatusBadge'
import { db } from '../data/db'
import { deleteRecipe, setRecipeStatus, useRecipe } from '../data/recipes'
import { addToShopping } from '../data/shopping'
import { SPACE_PATH } from '../domain/labels'
import { useBack } from '../hooks/useBack'
import { partsQuery, readServings } from '../domain/servings'
import { timerFromText } from '../domain/stepTimer'
import { scaleStepText } from '../domain/stepText'
import { formatDuration, totalMinutes } from '../domain/time'
import type { Recipe } from '../domain/types'
import { formatQuantity, scaleQuantity } from '../domain/units'
import { useFoods } from '../hooks/useFoods'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import './RecipeDetail.css'

/** Remplace chaque adresse web du texte par un lien court (le nom du site). */
function withShortLinks(text: string) {
  return text.split(/(https?:\/\/[^\s)]+)/).map((part, i) => {
    if (i % 2 === 0) return part
    let host = part
    try {
      host = new URL(part).hostname
    } catch {
      return part
    }
    return (
      <a key={i} href={part} target="_blank" rel="noreferrer">
        {host}
      </a>
    )
  })
}

export function RecipeDetail() {
  const { id } = useParams()
  const recipe = useRecipe(id)

  if (recipe === undefined) return <main className="page" aria-busy="true" />
  if (recipe === null || recipe.deletedAt) {
    return (
      <main className="page recipe-detail__missing">
        <p>Cette recette n’existe plus.</p>
        <Link to="/" className="button-secondary">
          Retour aux recettes
        </Link>
      </main>
    )
  }
  // key : un changement de recette repart de son nombre de parts.
  return <RecipeView key={recipe.id} recipe={recipe} />
}

/** Recette reçue par un lien de partage : sa partie « données » et sa photo, déjà décodée. */
export interface SharedView {
  data: string
  photoUrl?: string
}

/**
 * Fiche d'une recette. Avec `shared`, c'est la page d'un lien de partage : lecture seule,
 * sans rien qui renvoie au carnet (retour, modification, planning, courses).
 */
export function RecipeView({ recipe, shared }: { recipe: Recipe; shared?: SharedView }) {
  const foods = useFoods()
  const ownPhotoUrl = usePhotoUrl(shared ? undefined : recipe.photoId)
  const photoUrl = shared ? shared.photoUrl : ownPhotoUrl
  const [params, setParams] = useSearchParams()
  // Le nombre de parts vit dans l'adresse : il survit au retour arrière et au rechargement.
  const servings = readServings(params.get('parts'), recipe.servings)
  const setServings = (n: number) => setParams(partsQuery(n, recipe.servings), { replace: true })
  const [added, setAdded] = useState<number | null>(null)
  const [planning, setPlanning] = useState(false)
  const planButton = useRef<HTMLButtonElement>(null)
  /** Ferme le panneau et rend le focus au bouton « Planifier ». */
  const closePlan = () => {
    setPlanning(false)
    // Après le rendu : tant que le panneau est ouvert, la page derrière est inerte.
    setTimeout(() => planButton.current?.focus())
  }
  const [planned, setPlanned] = useState<{ date: string; meal: Meal; servings: number; link: string } | null>(null)
  const back = useBack(SPACE_PATH[recipe.status])
  const inCatalogue = !shared && recipe.status === 'a-tester'
  const cookingPath = shared ? `/partage/${shared.data}/cuisine` : `/recette/${recipe.id}/cuisine`
  const [kept, setKept] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  // Seuls les liens web s'ouvrent : un lien « javascript: » saisi par erreur n'est pas cliquable.
  const sourceUrl = recipe.sourceUrl && /^https?:\/\//i.test(recipe.sourceUrl) ? recipe.sourceUrl : undefined

  async function onRemove() {
    await deleteRecipe(recipe.id)
    if (recipe.photoId) await db.photos.delete(recipe.photoId)
    // L'écran précédent est en général le Catalogue : on y revient sans l'empiler une seconde fois.
    back()
  }
  const factor = servings / Math.max(1, recipe.servings)

  return (
    <main className="recipe-detail">
      <div className="recipe-detail__hero" data-testid="hero">
        {photoUrl ? <img src={photoUrl} alt={`Photo : ${recipe.name}`} /> : <RecipeTile id={recipe.id} name={recipe.name} />}
        {inCatalogue && (
          <div className="recipe-detail__status">
            <StatusBadge status={recipe.status} />
          </div>
        )}
        {!shared && (
          <>
            <button type="button" onClick={back} className="round-button recipe-detail__back" aria-label="Retour">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <ShareButton recipe={recipe} />
            <Link to={`/recette/${recipe.id}/modifier`} className="round-button recipe-detail__edit" aria-label="Modifier la recette">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 20h4L19 9l-4-4L4 16z" />
              </svg>
            </Link>
          </>
        )}
      </div>

      <div className="recipe-detail__content">
        <header className="recipe-detail__title">
          <h1>{recipe.name}</h1>
          {recipe.remarks && <p className="recipe-detail__remarks">Remarque : {withShortLinks(recipe.remarks)}</p>}
          {sourceUrl && (
            <a className="recipe-detail__source" href={sourceUrl} target="_blank" rel="noreferrer">
              Voir la recette d’origine
            </a>
          )}
        </header>

        {inCatalogue && (
          <section className="recipe-detail__catalogue" aria-label="Recette du catalogue">
            <button type="button" className="button-primary" onClick={() => setRecipeStatus(recipe.id, 'approuvee').then(() => setKept(true))}>
              Je l’ai testée, je la garde
            </button>
            {confirmRemove ? (
              <div className="recipe-edit__confirm" role="alertdialog" aria-label="Confirmer le retrait">
                <p>Retirer « {recipe.name} » du catalogue ?</p>
                <div>
                  <button type="button" className="button-danger" onClick={onRemove}>
                    Oui, retirer
                  </button>
                  <button type="button" className="button-secondary" onClick={() => setConfirmRemove(false)}>
                    Annuler
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="button-link" onClick={() => setConfirmRemove(true)}>
                Retirer du catalogue
              </button>
            )}
          </section>
        )}
        {kept && !inCatalogue && (
          <p role="status" className="recipe-detail__kept">
            Ajoutée à Mes recettes
          </p>
        )}

        <dl className="recipe-detail__times">
          <div>
            <dt>Préparation</dt>
            <dd>{formatDuration(recipe.prepMin)}</dd>
          </div>
          <div>
            <dt>Cuisson</dt>
            <dd>{formatDuration(recipe.cookMin)}</dd>
          </div>
          {recipe.restMin > 0 && (
            <div>
              <dt>Repos</dt>
              <dd>{formatDuration(recipe.restMin)}</dd>
            </div>
          )}
          <div>
            <dt>Total</dt>
            <dd>{formatDuration(totalMinutes(recipe))}</dd>
          </div>
        </dl>

        <MacroPanel recipe={recipe} foods={foods} servings={servings} stepper={
            <ServingsStepper
              value={servings}
              onChange={(n) => {
                setServings(n)
                setAdded(null)
                setPlanned(null)
              }}
            />
          } />

        <section className="recipe-detail__section">
          <h2>Ingrédients</h2>
          {recipe.ingredients.length === 0 ? (
            <p className="recipe-detail__empty">Aucun ingrédient.</p>
          ) : (
            <ul className="recipe-detail__ingredients">
              {recipe.ingredients.map((i) => (
                <li key={i.id}>
                  <span>{i.label}</span>
                  <span data-testid="qty">{formatQuantity(scaleQuantity(i.quantity, i.unit, factor), i.unit)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {recipe.equipment.length > 0 && (
          <section className="recipe-detail__section">
            <h2>Matériel</h2>
            <ul className="recipe-detail__equipment">
              {recipe.equipment.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="recipe-detail__section">
          <h2>Étapes</h2>
          {recipe.steps.length === 0 ? (
            <p className="recipe-detail__empty">Aucune étape.</p>
          ) : (
            <ol className="recipe-detail__steps">
              {recipe.steps.map((s) => (
                <li key={s.id}>
                  <span>
                    {scaleStepText(s.text, factor)}
                    {/* Durée rappelée seulement si le texte ne la donne pas déjà. */}
                    {s.timerSec && !timerFromText(s.text) ? <span className="recipe-detail__timer"> ({formatDuration(Math.round(s.timerSec / 60))})</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {!inCatalogue && !shared && (
          <button type="button" className="button-link recipe-detail__to-catalogue" onClick={() => setRecipeStatus(recipe.id, 'a-tester')}>
            Remettre dans le catalogue
          </button>
        )}
      </div>

      <div className="recipe-detail__actions">
        {!shared && (
          <>
            <p role="status" className="recipe-detail__added">
              {added !== null && (
                <>
                  Ajoutée aux courses pour {added} parts. <Link to="/courses">Voir la liste</Link>
                </>
              )}
              {planned && (
                <>
                  Planifiée {longDayLabel(planned.date)}, {planned.meal}, pour {planned.servings} part{planned.servings > 1 ? 's' : ''}.{' '}
                  <Link to={planned.link}>Voir la semaine</Link>
                </>
              )}
            </p>
            {planning && (
              <PlanPanel
                recipe={recipe}
                servings={servings}
                onCancel={closePlan}
                onDone={(date, meal, parts) => {
                  closePlan()
                  // Repas dans les 10 jours affichés par défaut : la Semaine s'ouvre sur aujourd'hui, sinon sur le jour planifié.
                  const shown = date < addDays(localDate(new Date()), WINDOW_DAYS)
                  setPlanned({ date, meal, servings: parts, link: shown ? '/semaine' : `/semaine?du=${date}` })
                }}
              />
            )}
            <button
              ref={planButton}
              type="button"
              className="button-secondary"
              aria-expanded={planning}
              onClick={() => {
                setPlanning(!planning)
                setAdded(null)
                setPlanned(null)
              }}
            >
              Planifier
            </button>
            <button
              type="button"
              className="button-secondary"
              onClick={async () => {
                await addToShopping(recipe, servings)
                setAdded(servings)
                setPlanned(null)
              }}
            >
              Ajouter aux courses
            </button>
          </>
        )}
        {/* Partagée sans étape, le mode cuisine n'aurait rien à montrer ni de quoi les ajouter. */}
        {!(shared && recipe.steps.length === 0) && (
          <Link to={`${cookingPath}${partsQuery(servings, recipe.servings)}`} className="button-primary recipe-detail__cook">
            Mode cuisine
          </Link>
        )}
      </div>
    </main>
  )
}
