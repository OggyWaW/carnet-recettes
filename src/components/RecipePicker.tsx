import { useRef, useState } from 'react'
import { useRecipes } from '../data/recipes'
import { planRecipe, unplan, useWeek } from '../data/week'
import { CATEGORIES } from '../domain/catalogue'
import { filterRecipes } from '../domain/filter'
import { computeNutrition } from '../domain/nutrition'
import { formatDuration, totalMinutes } from '../domain/time'
import type { Food, Recipe, Status } from '../domain/types'
import { dayLabel, recentRecipeIds, type Meal } from '../domain/week'
import { useFoods } from '../hooks/useFoods'
import { BottomSheet } from './BottomSheet'
import { RecipeThumb } from './RecipeThumb'
import './RecipePicker.css'

const SPACES: { status: Status; label: string }[] = [
  { status: 'approuvee', label: 'Mes recettes' },
  { status: 'a-tester', label: 'Catalogue' },
]

/** Délai pendant lequel un nouvel appui sur la même carte est ignoré. */
const DOUBLE_TAP_MS = 400

const byName =(a: Recipe, b: Recipe) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })

function meta(recipe: Recipe, foods: Map<string, Food> | undefined): string {
  const nutrition = foods ? computeNutrition(recipe, foods) : undefined
  const kcal = nutrition && nutrition.total.kcal > 0 ? `${Math.round(nutrition.perServing.kcal)} kcal / part` : null
  return [formatDuration(totalMinutes(recipe)), kcal].filter(Boolean).join(' · ')
}

/** Choix de recettes pour un repas : chaque appui ajoute (ou retire) la recette tout de suite. */
/**
 * Sans `onPick`, chaque appui planifie la recette sur le repas (ou la retire).
 * Avec `onPick` (Journée), chaque recette touchée est passée à `onPick` une fois, sans toucher au planning.
 */
export function RecipePicker({
  date,
  meal,
  label = meal,
  onClose,
  onPick,
}: {
  date: string
  meal: Meal
  /** Nom du moment dans le titre, s'il diffère du repas (« petit-déj »). */
  label?: string
  onClose: () => void
  onPick?: (recipe: Recipe) => void | Promise<void>
}) {
  const recipes = useRecipes()
  const week = useWeek()
  const foods = useFoods()
  const [query, setQuery] = useState('')
  const [pickedSpace, setPickedSpace] = useState<Status | null>(null)
  const [tag, setTag] = useState<string | null>('Plat')
  // Recettes ajoutées pendant cette ouverture, dans l'ordre : id de recette → id du créneau.
  const [added, setAdded] = useState<[string, string][]>([])
  const addedRef = useRef(new Map<string, string>())
  // Garde synchrone : un double appui rapide ne crée qu'un créneau.
  const busy = useRef(new Set<string>())
  // Récentes figées à l'ouverture : la rangée ne bouge pas pendant qu'on ajoute.
  const [recent, setRecent] = useState<string[] | null>(null)
  if (recent === null && week && recipes) setRecent(recentRecipeIds(week, new Map(recipes.map((r) => [r.id, r]))))

  const all = recipes ?? []
  const space = pickedSpace ?? (recipes && !all.some((r) => r.status === 'approuvee') ? 'a-tester' : 'approuvee')
  const filterTag = query.trim() ? null : tag
  const list = filterRecipes(all, query, filterTag, space).sort(byName)
  const byId = new Map(all.map((r) => [r.id, r]))
  const recentList = query.trim()
    ? []
    : (recent ?? []).flatMap((id) => {
        const r = byId.get(id)
        return r && (!filterTag || r.tags.includes(filterTag)) ? [r] : []
      })
  const addedIds = new Map(added)

  const where = `${dayLabel(date).toLocaleLowerCase('fr')} ${label}`

  async function toggle(recipe: Recipe) {
    if (busy.current.has(recipe.id)) return
    busy.current.add(recipe.id)
    try {
      // Lu dans la référence, pas dans le rendu : un appui juste après une écriture voit son résultat.
      const slotId = addedRef.current.get(recipe.id)
      if (slotId && onPick) return
      if (onPick) {
        await onPick(recipe)
        addedRef.current.set(recipe.id, recipe.id)
      } else if (slotId) {
        await unplan(slotId)
        addedRef.current.delete(recipe.id)
      } else {
        const id = await planRecipe({ date, meal, recipeId: recipe.id, servings: recipe.servings })
        addedRef.current.set(recipe.id, id)
      }
      setAdded([...addedRef.current])
    } finally {
      // Un second appui dans la foulée est un double appui, pas un retrait : il est ignoré.
      setTimeout(() => busy.current.delete(recipe.id), DOUBLE_TAP_MS)
    }
  }

  const count = added.length
  const footer = (
    <div className="recipe-picker__footer">
      {count > 0 && (
        <span className="recipe-picker__thumbs">
          {added.map(([id]) => {
            const r = byId.get(id)
            return r && <RecipeThumb key={id} recipe={r} size={34} round />
          })}
        </span>
      )}
      <p role="status" className="recipe-picker__count">
        {count === 0 ? 'Rien d’ajouté' : count === 1 ? '1 plat ajouté' : `${count} plats ajoutés`}
      </p>
      <button type="button" className="button-primary recipe-picker__done" onClick={onClose}>
        Terminé
      </button>
    </div>
  )

  return (
    <BottomSheet label={`Choisir des recettes pour ${where}`} title={`${dayLabel(date)} · ${label}`} tall onClose={onClose} footer={footer}>
      <input
        type="search"
        className="recipe-picker__search"
        aria-label="Rechercher une recette"
        placeholder="Recette ou ingrédient"
        value={query}
        // Pas de focus automatique : sur téléphone, le clavier cacherait les cartes.
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="recipe-picker__tabs" role="group" aria-label="Espace">
        {SPACES.map((s) => (
          <button key={s.status} type="button" aria-pressed={space === s.status} onClick={() => setPickedSpace(s.status)}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="recipe-picker__chips" role="group" aria-label="Type de plat">
        {CATEGORIES.map((c) => (
          <button key={c.tag} type="button" aria-pressed={tag === c.tag} onClick={() => setTag(tag === c.tag ? null : c.tag)}>
            {c.label}
          </button>
        ))}
      </div>

      {recentList.length > 0 && (
        <section className="recipe-picker__recent" aria-label="Récemment planifiées">
          <h3>Récemment planifiées</h3>
          <ul>
            {recentList.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-label={r.name}
                  aria-pressed={addedIds.has(r.id)}
                  onClick={() => void toggle(r)}
                >
                  <RecipeThumb recipe={r} size={104} />
                  <span className="recipe-picker__recent-name">{r.name}</span>
                  {addedIds.has(r.id) && (
                    <span className="recipe-picker__check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recipes && list.length === 0 ? (
        <p className="recipe-picker__empty">Aucune recette ici.</p>
      ) : (
        <ul className="recipe-picker__list" aria-label="Recettes">
          {list.map((r) => {
            const on = addedIds.has(r.id)
            return (
              <li key={r.id}>
                <button type="button" className="recipe-picker__card" aria-label={r.name} aria-pressed={on} onClick={() => void toggle(r)}>
                  <RecipeThumb recipe={r} size={60} />
                  <span className="recipe-picker__text">
                    <span className="recipe-picker__name">{r.name}</span>
                    <span className="recipe-picker__meta">{meta(r, foods)}</span>
                  </span>
                  <span className="recipe-picker__plus" aria-hidden="true">
                    {on ? '✓' : '+'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </BottomSheet>
  )
}
