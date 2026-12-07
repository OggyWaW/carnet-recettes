import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterChip } from '../components/FilterChip'
import { RecipeCard } from '../components/RecipeCard'
import { RecipeRow } from '../components/RecipeRow'
import { CATEGORIES, categoryOf, groupByCategory, STYLES } from '../domain/catalogue'
import { STATUS_LABELS } from '../domain/labels'
import { useRecipes } from '../data/recipes'
import { allTags, filterRecipes } from '../domain/filter'
import { SESSION_SEED, shuffleStable, tileSize } from '../domain/mosaic'
import type { Status } from '../domain/types'
import { useFoods } from '../hooks/useFoods'
import './RecipeList.css'

const EMPTY_TEXT: Record<Status, string> = {
  'approuvee': 'Aucune recette validée. Teste une recette du Catalogue ou ajoute la tienne.',
  'a-tester': 'Le catalogue est vide. Ajoute une recette à tester avec le + .',
}

/** Liste d'un espace : Mes recettes (approuvee) ou Catalogue (a-tester). */
export function RecipeList({ status }: { status: Status }) {
  const all = useRecipes()
  const foods = useFoods()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [category, setCategory] = useState<string | null>(null)

  if (all === undefined) return <main className="page" aria-busy="true" />

  const isCatalogue = status === 'a-tester'
  const recipes = all.filter((r) => r.status === status)
  const visible = filterRecipes(recipes, query, tag, null).filter((r) => category === null || categoryOf(r) === category)
  const tags = allTags(recipes)
  const styles = STYLES.filter((s) => recipes.some((r) => r.tags.includes(s)))
  const clearFilters = () => {
    setQuery('')
    setTag(null)
    setCategory(null)
  }

  return (
    <main className="page recipe-list">
      <div className="recipe-list__bar">
        <Link to="/frigo" className="recipe-list__fridge">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
            <path d="M6 10h12M9 5.5v2M9 13v3" />
          </svg>
          Frigo
        </Link>
        <div className="recipe-list__head-side">
          {recipes.length > 0 && <span className="recipe-list__count">{recipes.length} recette{recipes.length > 1 ? 's' : ''}</span>}
          <Link to="/reglages" className="recipe-list__settings" aria-label="Réglages">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
            </svg>
          </Link>
        </div>
      </div>
      <h1 className="page-title">{STATUS_LABELS[status]}</h1>

      {recipes.length === 0 ? (
        <div className="recipe-list__empty">
          <p>{EMPTY_TEXT[status]}</p>
          <Link to={`/nouvelle?dans=${status}`} className="button-primary">
            Ajouter une recette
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

          {isCatalogue ? (
            <>
              <div className="recipe-list__chips" role="group" aria-label="Catégories">
                <FilterChip label="Tout" pressed={category === null} onToggle={() => setCategory(null)} />
                {CATEGORIES.filter((c) => recipes.some((r) => categoryOf(r) === c.tag)).map((c) => (
                  <FilterChip key={c.tag} label={c.label} pressed={category === c.tag} onToggle={() => setCategory(category === c.tag ? null : c.tag)} />
                ))}
              </div>
              {styles.length > 0 && (
                <div className="recipe-list__chips" role="group" aria-label="Style">
                  {styles.map((s) => (
                    <FilterChip key={s} label={s} pressed={tag === s} onToggle={() => setTag(tag === s ? null : s)} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="recipe-list__chips" role="group" aria-label="Filtres">
              {tags.map((t) => (
                <FilterChip key={t} label={t} pressed={tag === t} onToggle={() => setTag(tag === t ? null : t)} />
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <div className="recipe-list__empty">
              <p>Aucune recette ne correspond.</p>
              <button type="button" className="button-secondary" onClick={clearFilters}>
                Effacer les filtres
              </button>
            </div>
          ) : isCatalogue ? (
            // Catalogue : liste compacte rangée par catégorie, plus lisible qu'une mosaïque quand les recettes sont nombreuses.
            groupByCategory(visible).map((g) => (
              <section key={g.key} className="recipe-list__group">
                <h2>
                  {g.label} ({g.recipes.length})
                </h2>
                <ul className="recipe-list__rows" aria-label={g.label}>
                  {g.recipes.map((r) => (
                    <li key={r.id}>
                      <RecipeRow recipe={r} foods={foods} />
                    </li>
                  ))}
                </ul>
              </section>
            ))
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
