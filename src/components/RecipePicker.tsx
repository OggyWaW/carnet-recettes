import { useState } from 'react'
import { useRecipes } from '../data/recipes'
import { filterRecipes } from '../domain/filter'
import { STATUS_LABELS } from '../domain/labels'
import type { Recipe, Status } from '../domain/types'
import { ServingsStepper } from './ServingsStepper'
import './RecipePicker.css'

const SPACES: Status[] = ['approuvee', 'a-tester']

/** Choix d'une recette (Mes recettes puis Catalogue), puis de ses parts. */
export function RecipePicker({
  title,
  onPick,
  onCancel,
}: {
  title: string
  onPick: (recipe: Recipe, servings: number) => void
  onCancel: () => void
}) {
  const recipes = useRecipes() ?? []
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<Recipe | null>(null)
  const [servings, setServings] = useState(1)

  return (
    <div
      className="recipe-picker"
      role="dialog"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel()
      }}
    >
      <p className="recipe-picker__title">{title}</p>

      {chosen ? (
        <div className="recipe-picker__servings">
          <p className="recipe-picker__chosen">{chosen.name}</p>
          <ServingsStepper value={servings} onChange={setServings} />
          <div className="recipe-picker__actions">
            {/* Le bouton de la recette choisie disparaît : le focus passe à la suite logique. */}
            <button type="button" className="button-primary" autoFocus onClick={() => onPick(chosen, servings)}>
              Ajouter
            </button>
            <button type="button" className="button-secondary" onClick={onCancel}>
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <>
          <input
            type="search"
            className="recipe-picker__search"
            aria-label="Rechercher une recette"
            placeholder="Recette ou ingrédient"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // Le panneau vient de s'ouvrir sur un geste de l'utilisateur : la recherche est la suite logique.
            autoFocus
          />
          {SPACES.map((status) => {
            const list = filterRecipes(recipes, query, null, status)
            return (
              <section key={status} className="recipe-picker__space" aria-label={STATUS_LABELS[status]}>
                <h3>{STATUS_LABELS[status]}</h3>
                {list.length === 0 ? (
                  <p className="recipe-picker__empty">Aucune recette.</p>
                ) : (
                  <ul>
                    {list.map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setChosen(r)
                            setServings(r.servings)
                          }}
                        >
                          {r.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
          <button type="button" className="button-secondary" onClick={onCancel}>
            Annuler
          </button>
        </>
      )}
    </div>
  )
}
