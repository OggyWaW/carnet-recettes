import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useRecipe } from '../data/recipes'
import { playAlarm } from '../domain/alarm'
import { partsQuery, readServings } from '../domain/servings'
import { scaleStepText } from '../domain/stepText'
import { formatClock } from '../domain/time'
import type { Recipe } from '../domain/types'
import { formatQuantity, scaleQuantity } from '../domain/units'
import { useBack } from '../hooks/useBack'
import { stepIngredients } from '../domain/stepIngredients'
import { stepTimerSec } from '../domain/stepTimer'
import { useTimers } from '../hooks/useTimers'
import { useWakeLock } from '../hooks/useWakeLock'
import './CookingMode.css'

export function CookingMode() {
  const { id } = useParams()
  const recipe = useRecipe(id)

  if (recipe === undefined) return <main className="cooking" aria-busy="true" />
  if (recipe === null || recipe.deletedAt) {
    return (
      <main className="cooking cooking--message">
        <p>Cette recette n’existe plus.</p>
        <Link to="/" className="cooking__secondary">
          Retour aux recettes
        </Link>
      </main>
    )
  }
  if (recipe.steps.length === 0) {
    return (
      <main className="cooking cooking--message">
        <p>Cette recette n’a pas encore d’étapes.</p>
        <Link to={`/recette/${recipe.id}/modifier`} className="cooking__primary">
          Ajouter des étapes
        </Link>
        <Link to={`/recette/${recipe.id}`} className="cooking__secondary">
          Retour à la recette
        </Link>
      </main>
    )
  }
  return <CookingView key={recipe.id} recipe={recipe} />
}

/** Mode cuisine d'une recette ; `exitTo` est la fiche où revenir (sans les parts), par défaut celle du carnet. */
export function CookingView({ recipe, exitTo = `/recette/${recipe.id}` }: { recipe: Recipe; exitTo?: string }) {
  const wakeLock = useWakeLock()
  const [params] = useSearchParams()
  const servings = readServings(params.get('parts'), recipe.servings)
  const factor = servings / Math.max(1, recipe.servings)
  // La fiche d'où l'on vient est déjà dans l'historique, avec ses parts ; ouvert directement, on la recrée.
  const leave = useBack(`${exitTo}${partsQuery(servings, recipe.servings)}`)
  const [index, setIndex] = useState(0)
  const [message, setMessage] = useState('')
  // Minuteur réglé à la main, sinon la durée écrite dans l’étape : toutes les recettes en ont un au même endroit.
  const durations = useMemo(() => recipe.steps.map(stepTimerSec), [recipe.steps])
  const uses = useMemo(() => stepIngredients(recipe.steps, recipe.ingredients), [recipe.steps, recipe.ingredients])
  const timers = useTimers(durations, (i) => {
    playAlarm()
    setMessage(`Minuteur de l’étape ${i + 1} terminé`)
  })

  const step = recipe.steps[index]
  const total = recipe.steps.length
  const isLast = index === total - 1
  const timer = timers.get(index)
  const others = timers.runningIndexes.filter((i) => i !== index)

  return (
    <main className="cooking">
      <div className="cooking__top">
        <button type="button" onClick={leave} className="cooking__close" aria-label="Quitter le mode cuisine">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {wakeLock && <span className="cooking__awake">Écran maintenu allumé</span>}
      </div>

      <div className="cooking__dots" aria-hidden="true">
        {recipe.steps.map((s, i) => (
          <span key={s.id} className={i <= index ? 'is-done' : undefined} />
        ))}
      </div>

      <section className="cooking__step" aria-live="polite">
        <span className="cooking__count">
          Étape {index + 1} sur {total}
        </span>
        <p className="cooking__text">{scaleStepText(step.text, factor)}</p>
        {uses[index].length > 0 && (
          // Ce qu'il faut sortir pour cette étape ; la quantité seulement si l'étape utilise tout l'ingrédient.
          <ul className="cooking__uses" aria-label="Ingrédients de l’étape">
            {uses[index].map(({ line, sharedWithOtherSteps }) => (
              <li key={line.id}>
                {line.label}
                {!sharedWithOtherSteps && <span> · {formatQuantity(scaleQuantity(line.quantity, line.unit, factor), line.unit)}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {durations[index] ? (
        <section className={`cooking__timer${timer.done ? ' is-done' : ''}`} aria-label="Minuteur">
          <div>
            <div className="cooking__timer-label">{timer.done ? 'Terminé' : 'Minuteur'}</div>
            <div className="cooking__clock" data-testid="clock">
              {formatClock(timer.remaining)}
            </div>
          </div>
          <div className="cooking__timer-buttons">
            {timer.running ? (
              <button type="button" onClick={() => timers.pause(index)} aria-label="Mettre en pause le minuteur">
                Pause
              </button>
            ) : (
              <button type="button" onClick={() => timers.start(index)} aria-label={timer.done ? 'Relancer le minuteur' : 'Démarrer le minuteur'}>
                {timer.done ? 'Relancer' : 'Démarrer'}
              </button>
            )}
            {(timer.running || timer.remaining !== durations[index]) && !timer.done && (
              <button type="button" className="cooking__reset" onClick={() => timers.reset(index)}>
                Réinitialiser
              </button>
            )}
          </div>
        </section>
      ) : null}

      {others.length > 0 && (
        <div className="cooking__others">
          <span>Autres minuteurs :</span>
          {others.map((i) => (
            <button key={i} type="button" onClick={() => setIndex(i)}>
              Étape {i + 1} : {formatClock(timers.get(i).remaining)}
            </button>
          ))}
        </div>
      )}

      <p role="status" className="cooking__status">
        {message}
      </p>

      <details className="cooking__ingredients">
        <summary>Ingrédients ({servings} parts)</summary>
        <ul>
          {recipe.ingredients.map((i) => (
            <li key={i.id}>
              <span>{i.label}</span>
              <span>{formatQuantity(scaleQuantity(i.quantity, i.unit, factor), i.unit)}</span>
            </li>
          ))}
        </ul>
      </details>

      <nav className="cooking__nav" aria-label="Étapes">
        <button type="button" className="cooking__secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          Précédente
        </button>
        {isLast ? (
          <button type="button" onClick={leave} className="cooking__primary">
            Terminer
          </button>
        ) : (
          <button type="button" className="cooking__primary" onClick={() => setIndex(index + 1)}>
            Suivante
          </button>
        )}
      </nav>
    </main>
  )
}
