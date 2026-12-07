import { useId } from 'react'
import type { Food, IngredientLine, Unit } from '../../domain/types'
import { defaultGramsPerUnit } from '../../domain/units'
import { NumberField } from './NumberField'

const UNITS: { value: Unit; label: string }[] = [
  { value: 'g', label: 'g' },
  { value: 'ml', label: 'ml' },
  { value: 'piece', label: 'pièce' },
  { value: 'cas', label: 'c. à soupe' },
  { value: 'cac', label: 'c. à café' },
]

const WEIGHT_LABELS: Record<Exclude<Unit, 'g'>, string> = {
  piece: 'Poids d’une pièce (g)',
  cas: 'Poids d’une c. à soupe (g)',
  cac: 'Poids d’une c. à café (g)',
  ml: 'Densité (g/ml)',
}

interface Props {
  line: IngredientLine
  food: Food | undefined
  foodsLoaded: boolean
  onChange: (line: IngredientLine) => void
  onRemove: () => void
}

export function IngredientRow({ line, food, foodsLoaded, onChange, onRemove }: Props) {
  const labelId = useId()
  const unitId = useId()
  const def = line.unit === 'g' ? undefined : defaultGramsPerUnit(line.unit, food)

  let ciqual: string
  if (!line.ciqualCode) ciqual = 'Aucun aliment Ciqual : non compté dans les calories'
  else if (food) ciqual = `Ciqual : ${food.name}`
  else ciqual = foodsLoaded ? 'Aliment Ciqual introuvable' : 'Ciqual : table non chargée'

  return (
    <fieldset className="ingredient-row" aria-label={`Ingrédient : ${line.label || 'sans nom'}`}>
      <div className="ingredient-row__top">
        <div className="field ingredient-row__label">
          <label htmlFor={labelId}>Nom de l’ingrédient</label>
          <input id={labelId} value={line.label} onChange={(e) => onChange({ ...line, label: e.target.value })} />
        </div>
        <button type="button" className="icon-button" aria-label={`Retirer ${line.label || 'l’ingrédient'}`} onClick={onRemove}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="ingredient-row__qty">
        <NumberField label="Quantité" value={line.quantity} onChange={(n) => onChange({ ...line, quantity: n ?? 0 })} />
        <div className="field">
          <label htmlFor={unitId}>Unité</label>
          <select
            id={unitId}
            value={line.unit}
            onChange={(e) => onChange({ ...line, unit: e.target.value as Unit, gramsPerUnit: undefined })}
          >
            {UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
        {line.unit !== 'g' && (
          <NumberField
            // Remonté quand l'aliment arrive : le poids par défaut dépend de la table chargée.
            key={`${line.unit}-${line.ciqualCode ?? ''}-${food ? 'food' : 'none'}`}
            label={WEIGHT_LABELS[line.unit]}
            value={line.gramsPerUnit ?? def}
            hint={line.gramsPerUnit === undefined && def === undefined ? 'Poids inconnu : renseigne-le pour les calories.' : undefined}
            onChange={(n) => onChange({ ...line, gramsPerUnit: n === undefined || n === def ? undefined : n })}
          />
        )}
      </div>

      <p className="ingredient-row__ciqual">{ciqual}</p>
    </fieldset>
  )
}
