import { ProfileButton } from '../components/ProfileButton'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useRecipes } from '../data/recipes'
import { clearShopping, removeFromShopping, toggleShoppingItem, useShopping } from '../data/shopping'
import { useWeek } from '../data/week'
import { aggregate, entryKey, isChecked, liveEntries, shoppingName } from '../domain/shopping'
import type { Food } from '../domain/types'
import { formatQuantity } from '../domain/units'
import { useFoods } from '../hooks/useFoods'
import './Shopping.css'

const NO_FOODS = new Map<string, Food>()

export function Shopping() {
  const state = useShopping()
  const recipes = useRecipes()
  const foods = useFoods()
  const week = useWeek()
  const slots = useMemo(() => new Map((week?.slots ?? []).map((s) => [s.id, s])), [week])
  const [confirmClear, setConfirmClear] = useState(false)

  const recipeMap = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  // Recettes supprimées depuis leur ajout : ignorées.
  const entries = useMemo(() => (state ? liveEntries(state).filter((e) => recipeMap.has(e.recipeId)) : []), [state, recipeMap])
  const groups = useMemo(() => aggregate(entries, recipeMap, foods ?? NO_FOODS, slots), [entries, recipeMap, foods, slots])

  if (!state || !recipes) return <main className="page" aria-busy="true" />

  const total = groups.reduce((n, g) => n + g.items.length, 0)
  const done = groups.reduce((n, g) => n + g.items.filter((i) => isChecked(state, i.key)).length, 0)

  return (
    <main className="page shopping">
      <header className="shopping__head">
        <h1 className="page-title">Courses</h1>
        <div className="shopping__side">
          {total > 0 && (
            <span className="shopping__count">
              {done} sur {total} dans le panier
            </span>
          )}
          <ProfileButton />
        </div>
      </header>

      {entries.length === 0 ? (
        <div className="shopping__empty">
          <p>Ta liste est vide. Ajoute une recette depuis sa fiche.</p>
          <Link to="/" className="button-primary">
            Voir les recettes
          </Link>
        </div>
      ) : (
        <>
          <section className="shopping__recipes" aria-labelledby="shopping-recipes">
            <h2 id="shopping-recipes">Recettes</h2>
            <ul>
              {entries.map((e) => {
                const recipe = recipeMap.get(e.recipeId)!
                const name = shoppingName(e, recipe, slots)
                return (
                  <li key={entryKey(e)}>
                    <Link to={`/recette/${recipe.id}`} className="shopping__recipe-name">
                      {name}
                    </Link>
                    <span className="shopping__servings">{e.servings} parts</span>
                    <button
                      type="button"
                      className="shopping__remove"
                      aria-label={`Retirer ${name} de la liste`}
                      onClick={() => removeFromShopping(entryKey(e))}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {groups.map((g) => (
            <section key={g.group} className="shopping__group" aria-labelledby={`group-${g.group}`}>
              <h2 id={`group-${g.group}`}>{g.group}</h2>
              <ul>
                {g.items.map((item) => {
                  const checked = isChecked(state, item.key)
                  return (
                    <li key={item.key} className={checked ? 'is-checked' : undefined}>
                      <label>
                        <input type="checkbox" checked={checked} onChange={(ev) => toggleShoppingItem(item.key, ev.target.checked)} />
                        <span className="shopping__label">{item.label}</span>{' '}
                        {item.quantity > 0 && <span className="shopping__qty">{formatQuantity(item.quantity, item.unit)}</span>}
                      </label>
                      {entries.length > 1 && <span className="shopping__from">{item.recipes.join(', ')}</span>}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}

          <div className="shopping__clear">
            {confirmClear ? (
              <>
                <p>Retirer toutes les recettes de la liste ?</p>
                <div className="shopping__clear-buttons">
                  <button type="button" className="button-secondary" onClick={() => setConfirmClear(false)}>
                    Annuler
                  </button>
                  <button
                    type="button"
                    className="button-danger"
                    onClick={async () => {
                      await clearShopping()
                      setConfirmClear(false)
                    }}
                  >
                    Oui, vider
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className="button-secondary" onClick={() => setConfirmClear(true)}>
                Vider la liste
              </button>
            )}
          </div>
        </>
      )}
    </main>
  )
}
