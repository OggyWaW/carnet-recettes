import { useId, useState } from 'react'

interface Props {
  label: string
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
}

/** Liste libre (tags, matériel) : Entrée ou « Ajouter » pour ajouter, × pour retirer. */
export function ListInput({ label, values, onChange, placeholder }: Props) {
  const id = useId()
  const [text, setText] = useState('')

  const add = () => {
    const v = text.trim()
    if (v && !values.some((x) => x.toLocaleLowerCase('fr') === v.toLocaleLowerCase('fr'))) onChange([...values, v])
    setText('')
  }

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
