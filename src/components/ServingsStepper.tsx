import { MAX_SERVINGS, MIN_SERVINGS } from '../domain/servings'
import './ServingsStepper.css'

export function ServingsStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="servings-stepper" role="group" aria-label="Nombre de parts">
      <button type="button" aria-label="Une part de moins" disabled={value <= MIN_SERVINGS} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span data-testid="servings" aria-live="polite">
        {value}
      </span>
      <button type="button" aria-label="Une part de plus" disabled={value >= MAX_SERVINGS} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  )
}
