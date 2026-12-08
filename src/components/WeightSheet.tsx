import { useState, type FormEvent } from 'react'
import { isValidWeight, MAX_WEIGHT, MIN_WEIGHT } from '../domain/body'
import { removeWeight, saveWeight } from '../data/tracking'
import type { WeightEntry } from '../domain/tracking'
import { parseDecimal } from '../domain/trackingFormat'
import { BottomSheet } from './BottomSheet'
import './ManualEntrySheet.css'

/** Noter une pesée (aujourd'hui par défaut), ou modifier / supprimer une pesée existante. */
export function WeightSheet({ entry, today, onClose }: { entry?: WeightEntry; today: string; onClose: () => void }) {
  const [kg, setKg] = useState(entry ? String(entry.kg).replace('.', ',') : '')
  const [date, setDate] = useState(entry?.date ?? today)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = parseDecimal(kg)
    if (value === undefined || !isValidWeight(value)) {
      setError(`Entre un poids entre ${MIN_WEIGHT} et ${MAX_WEIGHT} kg.`)
      return
    }
    if (!date || date > today) {
      setError('Choisis une date passée ou aujourd’hui.')
      return
    }
    await saveWeight(date, value, entry?.date)
    onClose()
  }

  async function remove() {
    if (entry) await removeWeight(entry.date)
    onClose()
  }

  return (
    <BottomSheet label={entry ? 'Modifier la pesée' : 'Noter mon poids'} title={entry ? 'Modifier la pesée' : 'Noter mon poids'} onClose={onClose}>
      <form className="manual-entry" onSubmit={submit} noValidate>
        <label className="manual-entry__field">
          Poids (kg)
          <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="78,4" />
        </label>
        <label className="manual-entry__field">
          Date
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </label>
        {error && (
          <p role="alert" className="manual-entry__field--wide manual-entry__error">
            {error}
          </p>
        )}
        <div className="manual-entry__buttons">
          {entry && (
            <button type="button" className="button-secondary" onClick={remove}>
              Supprimer
            </button>
          )}
          <button type="submit" className="button-primary">
            Enregistrer
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
