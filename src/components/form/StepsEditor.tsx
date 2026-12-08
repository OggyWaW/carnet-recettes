import type { Step } from '../../domain/types'
import { timerFromText } from '../../domain/stepTimer'
import { formatDecimal } from '../../domain/number'
import { NumberField } from './NumberField'

interface Props {
  steps: Step[]
  onChange: (steps: Step[]) => void
}

function move<T>(list: T[], from: number, to: number): T[] {
  const copy = [...list]
  const [item] = copy.splice(from, 1)
  copy.splice(to, 0, item)
  return copy
}

/** Durée lue dans le texte, en minutes, pour le champ minuteur laissé vide. */
function autoMinutes(text: string): string | undefined {
  const sec = timerFromText(text)
  return sec ? formatDecimal(Math.round((sec / 60) * 10) / 10) : undefined
}

export function StepsEditor({ steps, onChange }: Props) {
  const update = (i: number, step: Step) => onChange(steps.map((s, k) => (k === i ? step : s)))

  return (
    <div className="steps-editor">
      <p className="steps-editor__hint">
        Écris les quantités entre accolades, par exemple {'{90 g}'} ou {'{2}'}, pour qu’elles suivent le nombre de parts.
      </p>
      <ol>
        {steps.map((s, i) => (
          <li key={s.id} className="steps-editor__item">
            <div className="field">
              <label htmlFor={`step-${s.id}`}>Étape {i + 1}</label>
              <textarea id={`step-${s.id}`} rows={3} value={s.text} onChange={(e) => update(i, { ...s, text: e.target.value })} />
            </div>
            <div className="steps-editor__tools">
              <NumberField
                key={s.id}
                className="steps-editor__timer"
                label={`Minuteur de l’étape ${i + 1} (min)`}
                value={s.timerSec ? s.timerSec / 60 : undefined}
                // Vide : le minuteur reprend la durée écrite dans l’étape, montrée en grisé.
                placeholder={autoMinutes(s.text)}
                onChange={(n) => update(i, { ...s, timerSec: n ? Math.round(n * 60) : undefined })}
              />
              <div className="steps-editor__buttons">
                <button type="button" className="icon-button" aria-label={`Monter l’étape ${i + 1}`} disabled={i === 0} onClick={() => onChange(move(steps, i, i - 1))}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 15l6-6 6 6" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Descendre l’étape ${i + 1}`}
                  disabled={i === steps.length - 1}
                  onClick={() => onChange(move(steps, i, i + 1))}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
                <button type="button" className="icon-button" aria-label={`Retirer l’étape ${i + 1}`} onClick={() => onChange(steps.filter((_, k) => k !== i))}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="button-dashed" onClick={() => onChange([...steps, { id: crypto.randomUUID(), text: '' }])}>
        Ajouter une étape
      </button>
    </div>
  )
}
