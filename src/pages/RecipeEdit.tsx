import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { IngredientAdder } from '../components/form/IngredientAdder'
import { IngredientRow } from '../components/form/IngredientRow'
import { ListInput } from '../components/form/ListInput'
import { NumberField } from '../components/form/NumberField'
import { PhotoField } from '../components/form/PhotoField'
import { StepsEditor } from '../components/form/StepsEditor'
import { MAX_SERVINGS, MIN_SERVINGS } from '../domain/servings'
import { useBack } from '../hooks/useBack'
import { db } from '../data/db'
import { createEmptyRecipe, deleteRecipe, saveRecipe, useRecipe, useRecipes, type RecipeDraft } from '../data/recipes'
import { SPACE_PATH, STATUS_LABELS } from '../domain/labels'
import { EQUIPMENT_PRESETS, TAG_PRESETS, mergeSuggestions } from '../domain/presets'
import type { Food, IngredientLine, Status } from '../domain/types'
import { useFoods } from '../hooks/useFoods'
import './RecipeEdit.css'

export function RecipeEdit() {
  const { id } = useParams()
  const existing = useRecipe(id)
  const [params] = useSearchParams()
  // Le « + » indique l'onglet d'où l'on vient ; sans indication, une nouvelle recette va au Catalogue.
  const [fresh] = useState(() => createEmptyRecipe(params.get('dans') === 'approuvee' ? 'approuvee' : 'a-tester'))

  if (!id) return <RecipeForm initial={fresh} isNew />
  if (existing === undefined) return <main className="page" aria-busy="true" />
  if (existing === null || existing.deletedAt) {
    return (
      <main className="page">
        <p>Cette recette n’existe plus.</p>
        <Link to="/" className="button-secondary">
          Retour aux recettes
        </Link>
      </main>
    )
  }
  return <RecipeForm key={existing.id} initial={existing} isNew={false} />
}

/** Libellé court tiré du nom Ciqual : « Épinard, cru » → « Épinard ». */
const shortLabel = (food: Food) => food.name.split(',')[0].trim()

/** Lien saisi sans « https:// » (www.marmiton.org/…) : on l'ajoute, sinon la fiche ne l'afficherait pas. */
function cleanUrl(url: string | undefined): string | undefined {
  const trimmed = url?.trim()
  if (!trimmed) return undefined
  return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
}

const clamp =(n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))

function RecipeForm({ initial, isNew }: { initial: RecipeDraft; isNew: boolean }) {
  const navigate = useNavigate()
  const foods = useFoods()
  const foodList = useMemo(() => (foods ? [...foods.values()] : []), [foods])
  const [draft, setDraft] = useState<RecipeDraft>(initial)
  const [photo, setPhoto] = useState<Blob | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const recipes = useRecipes()
  const tagSuggestions = useMemo(() => mergeSuggestions(TAG_PRESETS, (recipes ?? []).flatMap((r) => r.tags)), [recipes])
  const equipmentSuggestions = useMemo(
    () => mergeSuggestions(EQUIPMENT_PRESETS, (recipes ?? []).flatMap((r) => r.equipment)),
    [recipes],
  )

  const set = <K extends keyof RecipeDraft>(key: K, value: RecipeDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setIngredient = (i: number, line: IngredientLine) => set('ingredients', draft.ingredients.map((l, k) => (k === i ? line : l)))
  const addIngredient = (line: Omit<IngredientLine, 'id'>) => set('ingredients', [...draft.ingredients, { id: crypto.randomUUID(), ...line }])

  const back = useBack(isNew ? SPACE_PATH[draft.status] : `/recette/${draft.id}`)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (draft.name.trim() === '') {
      setError('Donne un nom à la recette.')
      nameRef.current?.focus()
      return
    }
    setSaving(true)
    try {
      let photoId = draft.photoId
      if (photo !== undefined) {
        if (draft.photoId) await db.photos.delete(draft.photoId)
        photoId = undefined
        if (photo) {
          photoId = crypto.randomUUID()
          await db.photos.put({ id: photoId, blob: photo, synced: false })
        }
      }
      await saveRecipe({
        ...draft,
        photoId,
        name: draft.name.trim(),
        sourceUrl: cleanUrl(draft.sourceUrl),
        servings: clamp(draft.servings || MIN_SERVINGS, MIN_SERVINGS, MAX_SERVINGS),
        ingredients: draft.ingredients.filter((l) => l.label.trim() !== '').map((l) => ({ ...l, label: l.label.trim() })),
        steps: draft.steps.filter((s) => s.text.trim() !== '').map((s) => ({ ...s, text: s.text.trim() })),
      })
      // Une recette existante revient à sa fiche déjà dans l'historique, sans en empiler une autre.
      if (isNew) navigate(`/recette/${draft.id}`, { replace: true })
      else back()
    } catch {
      setError('L’enregistrement a échoué. Réessaie.')
      setSaving(false)
    }
  }

  async function onDelete() {
    await deleteRecipe(draft.id)
    if (draft.photoId) await db.photos.delete(draft.photoId)
    navigate(SPACE_PATH[initial.status], { replace: true })
  }

  return (
    <form className="recipe-edit" onSubmit={onSubmit} noValidate>
      <header className="recipe-edit__bar">
        <button type="button" className="recipe-edit__cancel" onClick={back}>
          Annuler
        </button>
        <h1>{isNew ? 'Nouvelle recette' : 'Modifier la recette'}</h1>
        <button type="submit" className="button-primary recipe-edit__save" disabled={saving}>
          Enregistrer
        </button>
      </header>

      <div className="recipe-edit__body">
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <PhotoField photoId={draft.photoId} pending={photo} onChange={setPhoto} />

        <div className="field">
          <label htmlFor="recipe-name">Nom</label>
          <input
            id="recipe-name"
            ref={nameRef}
            value={draft.name}
            aria-invalid={error === 'Donne un nom à la recette.'}
            onChange={(e) => {
              set('name', e.target.value)
              if (error) setError(undefined)
            }}
          />
        </div>

        <div className="segmented" role="group" aria-label="Espace">
          {(['approuvee', 'a-tester'] as Status[]).map((s) => (
            <button key={s} type="button" aria-pressed={draft.status === s} onClick={() => set('status', s)}>
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        <div className="recipe-edit__grid4">
          <NumberField label="Parts" value={draft.servings} onChange={(n) => set('servings', n ?? 0)} />
          <NumberField label="Prépa (min)" value={draft.prepMin} onChange={(n) => set('prepMin', Math.round(n ?? 0))} />
          <NumberField label="Cuisson (min)" value={draft.cookMin} onChange={(n) => set('cookMin', Math.round(n ?? 0))} />
          <NumberField label="Repos (min)" value={draft.restMin} onChange={(n) => set('restMin', Math.round(n ?? 0))} />
        </div>

        <section className="recipe-edit__section">
          <h2>Ingrédients</h2>
          {draft.ingredients.map((line, i) => (
            <IngredientRow
              key={line.id}
              line={line}
              food={line.ciqualCode ? foods?.get(line.ciqualCode) : undefined}
              foodsLoaded={foods !== undefined}
              onChange={(l) => setIngredient(i, l)}
              onRemove={() => set('ingredients', draft.ingredients.filter((_, k) => k !== i))}
            />
          ))}
          <IngredientAdder
            foods={foodList}
            onPickFood={(food) => addIngredient({ label: shortLabel(food), quantity: 100, unit: 'g', ciqualCode: food.code })}
            onPickFree={(label) => addIngredient({ label, quantity: 1, unit: 'piece' })}
          />
          {!foods && <p className="field__hint">Table des aliments non chargée : les suggestions sont indisponibles.</p>}
        </section>

        <section className="recipe-edit__section">
          <h2>Matériel</h2>
          <ListInput
            label="Ajouter du matériel"
            placeholder="Autre matériel"
            values={draft.equipment}
            onChange={(v) => set('equipment', v)}
            suggestions={equipmentSuggestions}
          />
        </section>

        <section className="recipe-edit__section">
          <h2>Étapes</h2>
          <StepsEditor steps={draft.steps} onChange={(s) => set('steps', s)} />
        </section>

        <section className="recipe-edit__section">
          <h2>Tags</h2>
          <ListInput label="Ajouter un tag" placeholder="Autre tag" values={draft.tags} onChange={(v) => set('tags', v)} suggestions={tagSuggestions} />
        </section>

        <div className="field">
          <label htmlFor="recipe-source">Lien de la recette d’origine</label>
          <input
            id="recipe-source"
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={draft.sourceUrl ?? ''}
            onChange={(e) => set('sourceUrl', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="recipe-remarks">Remarques</label>
          <textarea id="recipe-remarks" rows={3} value={draft.remarks} onChange={(e) => set('remarks', e.target.value)} />
        </div>

        {!isNew &&
          (confirmDelete ? (
            <div className="recipe-edit__confirm" role="alertdialog" aria-label="Confirmer la suppression">
              <p>Supprimer « {initial.name} » ? Elle disparaîtra aussi de tes autres appareils.</p>
              <div>
                <button type="button" className="button-danger" onClick={onDelete}>
                  Oui, supprimer
                </button>
                <button type="button" className="button-secondary" onClick={() => setConfirmDelete(false)}>
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="button-danger-outline" onClick={() => setConfirmDelete(true)}>
              Supprimer la recette
            </button>
          ))}
      </div>
    </form>
  )
}
