import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterChip } from '../components/FilterChip'
import { RecipeCard } from '../components/RecipeCard'
import { STATUS_LABELS } from '../domain/labels'
import { useRecipes } from '../data/recipes'
import { allTags, filterRecipes } from '../domain/filter'
import { SESSION_SEED, shuffleStable, tileSize } from '../domain/mosaic'
import type { Status } from '../domain/types'
import { useFoods } from '../hooks/useFoods'
import './RecipeList.css'

const STATUSES: Status[] = ['approuvee', 'a-tester']

export function RecipeList() {
  const recipes = useRecipes()
  const foods = useFoods()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [status, setStatus] = useState<Status | null>(null)

  if (recipes === undefined) return <main className="page" aria-busy="true" />

  const visible = filterRecipes(recipes, query, tag, status)
  const tags = allTags(recipes)
  const clearFilters = () => {
    setQuery('')
    setTag(null)
    setStatus(null)
  }

  return (
    <main className="page recipe-list">
      <header className="recipe-list__head">
        <h1 className="page-title">Mes recettes</h1>
        <div className="recipe-list__head-side">
          {recipes.length > 0 && <span className="recipe-list__count">{recipes.length} recette{recipes.length > 1 ? 's' : ''}</span>}
          <Link to="/reglages" className="recipe-list__settings" aria-label="Réglages">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
            </svg>
          </Link>
        </div>
      </header>

      {recipes.length === 0 ? (
        <div className="recipe-list__empty">
          <p>Aucune recette. Ajoute ta première recette.</p>
          <Link to="/nouvelle" className="button-primary">
            Créer ma première recette
          </Link>
        </div>
      ) : (
        <>
          <label className="recipe-list__search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Recette ou ingrédient (ex. pois chiches)"
              aria-label="Rechercher une recette ou un ingrédient"
            />
          </label>

          <div className="recipe-list__chips" role="group" aria-label="Filtres">
            {STATUSES.map((s) => (
              <FilterChip key={s} label={STATUS_LABELS[s]} pressed={status === s} onToggle={() => setStatus(status === s ? null : s)} />
            ))}
            {tags.length > 0 && <span className="recipe-list__chips-sep" aria-hidden="true" />}
            {tags.map((t) => (
              <FilterChip key={t} label={t} pressed={tag === t} onToggle={() => setTag(tag === t ? null : t)} />
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="recipe-list__empty">
              <p>Aucune recette ne correspond.</p>
              <button type="button" className="button-secondary" onClick={clearFilters}>
                Effacer les filtres
              </button>
            </div>
          ) : (
            <ul className="recipe-list__items">
              {shuffleStable(visible, SESSION_SEED).map((r, i, list) => (
                <li key={r.id} className={`recipe-list__item--${tileSize(i, list.length)}`}>
                  <RecipeCard recipe={r} foods={foods} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  )
}
