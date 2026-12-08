import { useId, useMemo, useState } from 'react'
import { searchFoods } from '../../domain/search'
import type { Food } from '../../domain/types'

interface Props {
  foods: Food[]
  onPickFood: (food: Food) => void
  onPickFree: (label: string) => void
  /** Textes propres à un autre usage (ex. noter un aliment dans la Journée). */
  label?: string
  placeholder?: string
  freeLabel?: (text: string) => string
}

/** Saisie d'un ingrédient avec suggestions Ciqual ; un libellé libre reste possible. */
export function IngredientAdder({
  foods,
  onPickFood,
  onPickFree,
  label = 'Ajouter un ingrédient',
  placeholder = 'ex. épinard, farine, œuf',
  freeLabel = (text) => `Ajouter « ${text} » sans aliment`,
}: Props) {
  const id = useId()
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const matches = useMemo(() => searchFoods(foods, text), [foods, text])
  const trimmed = text.trim()
  const options = trimmed === '' ? [] : [...matches.map((f) => ({ food: f })), { free: trimmed }]

  const choose = (i: number) => {
    const o = options[i]
    if (!o) return
    if ('food' in o) onPickFood(o.food)
    else onPickFree(o.free)
    setText('')
    setActive(0)
  }

  return (
    <div className="ingredient-adder">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        role="combobox"
        aria-expanded={options.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={options.length > 0 ? `${id}-opt-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(options.length - 1, a + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(0, a - 1))
          } else if (e.key === 'Enter') {
            e.preventDefault()
            choose(active)
          } else if (e.key === 'Escape') {
            setText('')
          }
        }}
      />
      {options.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="ingredient-adder__list">
          {options.map((o, i) => (
            <li
              key={'food' in o ? o.food.code : 'free'}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              {'food' in o ? (
                <>
                  {o.food.name} <span className="ingredient-adder__kcal">{o.food.kcal} kcal / 100 g</span>
                </>
              ) : (
                freeLabel(o.free)
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
