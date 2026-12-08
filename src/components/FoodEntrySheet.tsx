import { useMemo, useState, type FormEvent } from 'react'
import { addFoodEntry, removeEntry, updateFoodEntry } from '../data/tracking'
import { foodValues } from '../domain/meal'
import { MOMENT_LABELS, type FoodAmount, type JournalEntry, type Moment } from '../domain/tracking'
import { foodLabel, formatGrams, formatKcal } from '../domain/trackingFormat'
import type { Food, IngredientLine } from '../domain/types'
import { useFoods } from '../hooks/useFoods'
import { BottomSheet } from './BottomSheet'
import { IngredientAdder } from './form/IngredientAdder'
import { IngredientRow } from './form/IngredientRow'
import './FoodEntrySheet.css'

const NO_FOODS = new Map<string, Food>()

const toLine = (name: string, food: FoodAmount): IngredientLine => ({
  id: 'aliment',
  label: name,
  quantity: food.quantity,
  unit: food.unit,
  ciqualCode: food.code,
  gramsPerUnit: food.gramsPerUnit,
})

function toAmount(line: IngredientLine): FoodAmount {
  const amount: FoodAmount = { code: line.ciqualCode!, quantity: line.quantity, unit: line.unit }
  if (line.gramsPerUnit !== undefined) amount.gramsPerUnit = line.gramsPerUnit
  return amount
}

/**
 * Noter un aliment de la table Ciqual hors recette : on le cherche, on donne sa quantité,
 * calories et macros se calculent. Pas dans la table : on passe à la saisie à la main.
 */
export function FoodEntrySheet({
  date,
  moment,
  entry,
  recents = [],
  onClose,
  onManual,
}: {
  date: string
  moment: Moment
  /** Ligne à modifier ; absente pour un ajout. */
  entry?: JournalEntry
  recents?: JournalEntry[]
  onClose: () => void
  /** Ouvre la saisie à la main, avec le texte tapé comme nom. */
  onManual: (name: string) => void
}) {
  const loaded = useFoods()
  const foods = loaded ?? NO_FOODS
  const list = useMemo(() => [...foods.values()], [foods])
  const [line, setLine] = useState<IngredientLine | null>(entry?.food ? toLine(entry.name, entry.food) : null)

  const result = line?.ciqualCode ? foodValues(toAmount(line), line.label, foods) : undefined

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!line || !result) return
    const food = toAmount(line)
    const name = line.label.trim() || foods.get(food.code)?.name || 'Aliment'
    if (entry) await updateFoodEntry(entry.id, { name, food, values: result.values })
    else await addFoodEntry({ date, moment, name, food, values: result.values })
    onClose()
  }

  async function remove() {
    if (entry) await removeEntry(entry.id)
    onClose()
  }

  const title = entry ? 'Modifier' : `${MOMENT_LABELS[moment]} · un aliment`
  return (
    <BottomSheet label={entry ? `Modifier ${entry.name}` : 'Ajouter un aliment'} title={title} onClose={onClose} tall>
      {line ? (
        <form className="food-entry" onSubmit={submit}>
          <IngredientRow
            line={line}
            food={line.ciqualCode ? foods.get(line.ciqualCode) : undefined}
            foodsLoaded={loaded !== undefined}
            onChange={setLine}
            onRemove={() => setLine(null)}
          />
          <p className="food-entry__values" role="status">
            {result
              ? `${formatKcal(result.values.kcal)} kcal · P ${formatGrams(result.values.protein ?? 0)} g · G ${formatGrams(result.values.carbs ?? 0)} g · L ${formatGrams(result.values.fat ?? 0)} g`
              : loaded
                ? 'Indique le poids pour calculer les calories.'
                : 'La table des aliments n’est pas encore chargée : il faut une connexion la première fois.'}
          </p>
          <div className="manual-entry__buttons">
            {entry && (
              <button type="button" className="button-secondary" onClick={remove}>
                Supprimer
              </button>
            )}
            <button type="submit" className="button-primary" disabled={!result}>
              {entry ? 'Enregistrer' : 'Ajouter'}
            </button>
          </div>
        </form>
      ) : (
        <div className="food-entry">
          <IngredientAdder
            foods={list}
            label="Chercher un aliment"
            placeholder="ex. pâtes, pomme, coca"
            freeLabel={(text) => `Pas dans la liste ? Saisir « ${text} » à la main`}
            onPickFood={(food) => setLine({ id: 'aliment', label: food.name, quantity: 100, unit: 'g', ciqualCode: food.code })}
            onPickFree={onManual}
          />
          <button type="button" className="button-link food-entry__manual" onClick={() => onManual('')}>
            Pas dans la liste ? Saisir à la main
          </button>
          {recents.length > 0 && (
            <section className="manual-entry__recents" aria-labelledby="food-recents">
              <h3 id="food-recents">Récents</h3>
              <ul>
                {recents.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setLine(toLine(r.name, r.food!))}>
                      <span>{foodLabel(r.name, r.food!)}</span>
                      <span>{Math.round(r.perPortion?.kcal ?? 0)} kcal</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
