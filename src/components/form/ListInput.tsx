import { useId, useState } from 'react'

interface Props {
  label: string
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  /** Valeurs proposées en un geste ; celles déjà choisies sont masquées. */
  suggestions?: string[]
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr')

/** Liste libre (tags, matériel) : suggestion en un geste, Entrée ou « Ajouter » pour ajouter, × pour retirer. */
export function ListInput({ label, values, onChange, placeholder, suggestions = [] }: Props) {
  const id = useId()
  const [text, setText] = useState('')

  const addValue = (raw: string) => {
    const v = raw.trim()
    if (v && !values.some((x) => same(x, v))) onChange([...values, v])
  }
  const add = () => {
    addValue(text)
    setText('')
  }
  const remaining = suggestions.filter((s) => !values.some((v) => same(v, s)))

  return (
    <div className="list-input">
      {values.length > 0 && (
        <ul className="list-input__chips">
          {values.map((v) => (
            <li key={v}>
              {v}
              <button type="button" aria-label={`Retirer ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {remaining.length > 0 && (
        <ul className="list-input__suggestions">
          {remaining.map((s) => (
            <li key={s}>
              <button type="button" aria-label={`Ajouter ${s}`} onClick={() => addValue(s)}>
                <span aria-hidden="true">+</span> {s}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="list-input__add">
        <label htmlFor={id} className="visually-hidden">
          {label}
        </label>
        <input
          id={id}
          value={text}
          placeholder={placeholder ?? label}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
        />
        <button type="button" className="button-secondary" onClick={add} disabled={text.trim() === ''}>
          Ajouter
        </button>
      </div>
    </div>
  )
}
