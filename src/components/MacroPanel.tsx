import type { ReactNode } from 'react'
import { computeNutrition } from '../domain/nutrition'
import type { Food, Recipe } from '../domain/types'
import './MacroPanel.css'

interface Props {
  recipe: Recipe
  foods: Map<string, Food> | undefined
  servings: number
  /** Contrôle du nombre de parts, affiché dans l'en-tête du panneau. */
  stepper: ReactNode
}

const MACROS = [
  { key: 'protein', label: 'Protéines', kcalPerGram: 4, className: 'macro--protein' },
  { key: 'carbs', label: 'Glucides', kcalPerGram: 4, className: 'macro--carbs' },
  { key: 'fat', label: 'Lipides', kcalPerGram: 9, className: 'macro--fat' },
] as const

export function MacroPanel({ recipe, foods, servings, stepper }: Props) {
  if (!foods) {
    return (
      <section className="macro-panel" aria-label="Valeurs nutritionnelles">
        <div className="macro-panel__head">
          <p className="macro-panel__note">Valeurs nutritionnelles indisponibles : la table des aliments n’est pas chargée.</p>
          {stepper}
        </div>
      </section>
    )
  }

  const { perServing, missing } = computeNutrition(recipe, foods)
  const energy = MACROS.map((m) => perServing[m.key] * m.kcalPerGram)
  const energySum = energy.reduce((a, b) => a + b, 0)
  const shares = energy.map((e) => (energySum > 0 ? Math.round((e / energySum) * 100) : 0))
  const perKcal = Math.round(perServing.kcal)

  return (
    <section className="macro-panel" aria-label="Valeurs nutritionnelles">
      <div className="macro-panel__head">
        <div>
          <div className="macro-panel__kcal">
            <span data-testid="kcal-per-serving">{perKcal}</span>
            <small> kcal / part</small>
          </div>
          <div className="macro-panel__total" data-testid="kcal-total">
            {Math.round(perServing.kcal * servings)} kcal pour {servings} {servings > 1 ? 'parts' : 'part'}
          </div>
        </div>
        {stepper}
      </div>

      <div
        className="macro-panel__bar"
        role="img"
        aria-label={`Répartition de l'énergie : protéines ${shares[0]} %, glucides ${shares[1]} %, lipides ${shares[2]} %`}
      >
        {MACROS.map((m, i) => (
          <div key={m.key} className={m.className} style={{ width: `${shares[i]}%` }} />
        ))}
      </div>

      <dl className="macro-panel__grid">
        {MACROS.map((m) => (
          <div key={m.key}>
            <dt>
              <span className={`macro-panel__dot ${m.className}`} aria-hidden="true" />
              {m.label}
            </dt>
            <dd>{Math.round(perServing[m.key])} g</dd>
          </div>
        ))}
      </dl>

      <p className="macro-panel__note">
        {missing.length > 0 ? `Valeurs partielles : ${missing.join(', ')}` : 'Valeurs par part, calculées avec la table Ciqual.'}
      </p>
    </section>
  )
}
