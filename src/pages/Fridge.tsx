import { useId, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { RecipeTile } from '../components/RecipeTile'
import { useRecipes } from '../data/recipes'
import {
  claudeMessage,
  foodKey,
  fridgeOptions,
  frequentFoods,
  matchRecipes,
  searchFridge,
  type FridgeMatch,
  type FridgeOption,
} from '../domain/fridge'
import { useBack } from '../hooks/useBack'
import { useFoods } from '../hooks/useFoods'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import './RecipeEdit.css'
import './Fridge.css'

const MAX_FOODS = 5

/** Aliments de l'adresse, sans doublon ni vide, 5 au plus. */
function readPicked(values: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of values) {
    const v = raw.trim()
    const key = foodKey(v)
    if (!key || seen.has(key)) continue
    seen.add(key)
    result.push(v)
  }
  return result.slice(0, MAX_FOODS)
}

type CopyState = { kind: 'idle' } | { kind: 'copied' } | { kind: 'failed'; message: string }

/** « Vide ton frigo » : recettes qui utilisent les aliments choisis, d'abord dans Mes recettes. */
export function Fridge() {
  const recipes = useRecipes()
  const foods = useFoods()
  const back = useBack('/')
  const [params, setParams] = useSearchParams()
  const address = params.toString()
  // Même adresse, même tableau : la recherche d'aliment n'est pas recalculée à chaque rendu.
  const picked = useMemo(() => readPicked(new URLSearchParams(address).getAll('a')), [address])
  const [copy, setCopy] = useState<CopyState>({ kind: 'idle' })

  const options = useMemo(() => fridgeOptions(foods ? [...foods.values()] : [], recipes ?? [], foods), [foods, recipes])
  const frequent = useMemo(() => frequentFoods(recipes ?? []), [recipes])

  const setPicked = (list: string[]) => {
    // L'adresse garde le choix : retour depuis une fiche et rechargement le retrouvent.
    setParams(
      list.map((a): [string, string] => ['a', a]),
      { replace: true },
    )
    setCopy({ kind: 'idle' })
  }
  const add = (label: string) => {
    if (picked.length < MAX_FOODS && !picked.some((p) => foodKey(p) === foodKey(label))) setPicked([...picked, label])
  }

  const full = picked.length >= MAX_FOODS
  const pickedKeys = new Set(picked.map(foodKey))
  const quick = frequent.filter((f) => !pickedKeys.has(foodKey(f)))
  const matches = recipes && picked.length > 0 ? matchRecipes(recipes, picked, foods) : []

  async function askClaude() {
    const message = claudeMessage(picked)
    try {
      await navigator.clipboard.writeText(message)
      setCopy({ kind: 'copied' })
    } catch {
      setCopy({ kind: 'failed', message })
    }
  }

  return (
    <main className="page fridge">
      <header className="fridge__head">
        <button type="button" className="fridge__back" onClick={back} aria-label="Retour">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 className="page-title">Vide ton frigo</h1>
      </header>

      <FoodPicker options={options} exclude={picked} disabled={full} onPick={add} />
      {full && <p className="fridge__hint">5 aliments au maximum.</p>}

      {picked.length > 0 && (
        <ul className="list-input__chips" aria-label="Aliments choisis">
          {picked.map((p) => (
            <li key={p}>
              {p}
              <button type="button" aria-label={`Retirer ${p}`} onClick={() => setPicked(picked.filter((x) => x !== p))}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {!full && quick.length > 0 && (
        <div className="fridge__quick" role="group" aria-label="Souvent dans tes recettes">
          <span className="fridge__quick-title">Souvent dans tes recettes</span>
          <ul className="list-input__suggestions">
            {quick.map((f) => (
              <li key={f}>
                <button type="button" aria-label={`Ajouter ${f}`} onClick={() => add(f)}>
                  <span aria-hidden="true">+</span> {f}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {picked.length === 0 ? (
        <p className="fridge__hint">Choisis 1 à 5 aliments à utiliser.</p>
      ) : recipes === undefined ? (
        <div aria-busy="true" />
      ) : (
        <>
          <Results title="Dans mes recettes" matches={matches.filter((m) => m.recipe.status === 'approuvee')} total={picked.length} />
          <Results title="Dans le catalogue" matches={matches.filter((m) => m.recipe.status === 'a-tester')} total={picked.length} />

          <div className="fridge__claude">
            <button type="button" className="button-secondary" onClick={askClaude}>
              Demander des idées à Claude
            </button>
            <div role="status">
              {copy.kind === 'copied' && <p>Message copié. Colle-le dans ta conversation avec Claude.</p>}
              {copy.kind === 'failed' && (
                <>
                  <p>Copie ce message :</p>
                  <p className="fridge__message">{copy.message}</p>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  )
}

function Results({ title, matches, total }: { title: string; matches: FridgeMatch[]; total: number }) {
  return (
    <section className="fridge__section" aria-label={title}>
      <h2>{title}</h2>
      {matches.length === 0 ? (
        <p className="fridge__empty">Aucune recette avec ces aliments.</p>
      ) : (
        <ul className="fridge__results">
          {matches.map((m) => (
            <li key={m.recipe.id}>
              <ResultRow match={m} total={total} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ResultRow({ match, total }: { match: FridgeMatch; total: number }) {
  const { recipe, used } = match
  const photoUrl = usePhotoUrl(recipe.photoId)
  return (
    <Link to={`/recette/${recipe.id}`} className="fridge__result">
      <span className="fridge__thumb">
        {photoUrl ? <img src={photoUrl} alt="" /> : <RecipeTile id={recipe.id} name={recipe.name} />}
      </span>
      <span className="fridge__result-text">
        <span className="fridge__result-name">{recipe.name}</span>
        <span className="fridge__result-used">
          Utilise : {used.map((u) => u.toLocaleLowerCase('fr')).join(', ')} ({used.length} sur {total})
        </span>
      </span>
    </Link>
  )
}

/** Recherche d'aliment, même fonctionnement au clavier que la saisie d'ingrédient. */
function FoodPicker({
  options,
  exclude,
  disabled,
  onPick,
}: {
  options: FridgeOption[]
  exclude: string[]
  disabled: boolean
  onPick: (label: string) => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const matches = useMemo(() => searchFridge(options, text, exclude), [options, text, exclude])
  const open = !disabled && matches.length > 0

  const choose = (i: number) => {
    const o = matches[i]
    if (!o) return
    onPick(o.label)
    setText('')
    setActive(0)
  }

  return (
    <div className="ingredient-adder fridge__picker">
      <input
        role="combobox"
        aria-label="Ajouter un aliment"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
        autoComplete="off"
        placeholder="ex. courgette, tomate"
        // Pas « disabled » : le champ garderait le focus perdu au 5e aliment choisi au clavier.
        aria-disabled={disabled || undefined}
        readOnly={disabled}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.max(0, Math.min(matches.length - 1, a + 1)))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(0, a - 1))
          } else if (e.key === 'Enter') {
            e.preventDefault()
            choose(active)
          } else if (e.key === 'Escape') {
            setText('')
          }
        }}
      />
      {open && (
        <ul id={`${id}-list`} role="listbox" className="ingredient-adder__list">
          {matches.map((o, i) => (
            <li
              key={o.label}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              {o.label}
              {o.inRecipes && <span className="ingredient-adder__kcal">dans tes recettes</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
