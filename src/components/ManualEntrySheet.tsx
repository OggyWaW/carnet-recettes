import { useState, type FormEvent } from 'react'
import { addManualEntry, removeEntry, updateManualEntry } from '../data/tracking'
import { MOMENT_LABELS, type JournalEntry, type Moment, type PortionValues } from '../domain/tracking'
import { parseDecimal } from '../domain/trackingFormat'
import { BottomSheet } from './BottomSheet'
import './ManualEntrySheet.css'

const show = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','))

/** Saisie à la main d'un aliment hors recette : nom et kcal obligatoires, macros facultatives. */
export function ManualEntrySheet({
  date,
  moment,
  entry,
  recents = [],
  initialName = '',
  replaceId,
  onClose,
}: {
  date: string
  moment: Moment
  /** Ligne à modifier ; absente pour un ajout. */
  entry?: JournalEntry
  recents?: JournalEntry[]
  /** Nom déjà tapé ailleurs (aliment introuvable dans la table). */
  initialName?: string
  /** Ligne (un aliment de la table) que cette saisie remplace au lieu de s'y ajouter. */
  replaceId?: string
  onClose: () => void
}) {
  const [name, setName] = useState(entry?.name ?? initialName)
  const [kcal, setKcal] = useState(show(entry?.perPortion?.kcal))
  const [protein, setProtein] = useState(show(entry?.perPortion?.protein))
  const [carbs, setCarbs] = useState(show(entry?.perPortion?.carbs))
  const [fat, setFat] = useState(show(entry?.perPortion?.fat))

  const values = { kcal: parseDecimal(kcal), protein: parseDecimal(protein), carbs: parseDecimal(carbs), fat: parseDecimal(fat) }
  const valid =
    name.trim() !== '' &&
    values.kcal !== undefined &&
    Object.values(values).every((v) => v === undefined || (Number.isFinite(v) && v >= 0))

  function fill(from: JournalEntry) {
    setName(from.name)
    setKcal(show(from.perPortion?.kcal))
    setProtein(show(from.perPortion?.protein))
    setCarbs(show(from.perPortion?.carbs))
    setFat(show(from.perPortion?.fat))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const perPortion: PortionValues = { kcal: values.kcal! }
    if (values.protein !== undefined) perPortion.protein = values.protein
    if (values.carbs !== undefined) perPortion.carbs = values.carbs
    if (values.fat !== undefined) perPortion.fat = values.fat
    if (entry) await updateManualEntry(entry.id, { name: name.trim(), values: perPortion })
    else if (replaceId) await updateManualEntry(replaceId, { name: name.trim(), values: perPortion })
    else await addManualEntry({ date, moment, name: name.trim(), values: perPortion })
    onClose()
  }

  async function remove() {
    if (entry) await removeEntry(entry.id)
    onClose()
  }

  const title = entry ? 'Modifier' : `${MOMENT_LABELS[moment]} · saisir à la main`
  return (
    <BottomSheet label={entry ? `Modifier ${entry.name}` : 'Saisir à la main'} title={title} onClose={onClose}>
      <form className="manual-entry" onSubmit={submit}>
        <label className="manual-entry__field manual-entry__field--wide">
          Nom
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Café au lait, 2 tartines" />
        </label>
        <label className="manual-entry__field">
          Calories (kcal)
          <input inputMode="decimal" value={kcal} onChange={(e) => setKcal(e.target.value)} />
        </label>
        <label className="manual-entry__field">
          Protéines (g)
          <input inputMode="decimal" value={protein} onChange={(e) => setProtein(e.target.value)} placeholder="facultatif" />
        </label>
        <label className="manual-entry__field">
          Glucides (g)
          <input inputMode="decimal" value={carbs} onChange={(e) => setCarbs(e.target.value)} placeholder="facultatif" />
        </label>
        <label className="manual-entry__field">
          Lipides (g)
          <input inputMode="decimal" value={fat} onChange={(e) => setFat(e.target.value)} placeholder="facultatif" />
        </label>
        <div className="manual-entry__buttons">
          {entry && (
            <button type="button" className="button-secondary" onClick={remove}>
              Supprimer
            </button>
          )}
          <button type="submit" className="button-primary" disabled={!valid}>
            {entry ? 'Enregistrer' : 'Ajouter'}
          </button>
        </div>
      </form>
      {!entry && recents.length > 0 && (
        <section className="manual-entry__recents" aria-labelledby="manual-recents">
          <h3 id="manual-recents">Récents</h3>
          <ul>
            {recents.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => fill(r)}>
                  <span>{r.name}</span>
                  <span>{Math.round(r.perPortion?.kcal ?? 0)} kcal</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </BottomSheet>
  )
}
