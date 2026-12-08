import { useId, useState } from 'react'
import { formatDecimal, parseDecimal } from '../../domain/number'

interface Props {
  label: string
  value: number | undefined
  /** undefined quand le champ est vidé. */
  onChange: (n: number | undefined) => void
  hint?: string
  /** Valeur montrée en grisé quand le champ est vide. */
  placeholder?: string
  className?: string
}

/**
 * Champ numérique tolérant la virgule. Le texte saisi reste tel quel pendant la frappe
 * (« 1, » ne devient pas « 1 ») ; remonter le composant (key) pour forcer une nouvelle valeur.
 */
export function NumberField({ label, value, onChange, hint, placeholder, className }: Props) {
  const id = useId()
  const [text, setText] = useState(value === undefined ? '' : formatDecimal(value))
  return (
    <div className={`field ${className ?? ''}`}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          setText(e.target.value)
          if (e.target.value.trim() === '') return onChange(undefined)
          const n = parseDecimal(e.target.value)
          if (!Number.isNaN(n)) onChange(n)
        }}
      />
      {hint && (
        <small id={`${id}-hint`} className="field__hint">
          {hint}
        </small>
      )}
    </div>
  )
}
