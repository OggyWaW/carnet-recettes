import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ListInput } from './ListInput'

function Harness({ initial = [] as string[], suggestions = ['Four', 'Poêle', 'Wok'] }) {
  const [values, setValues] = useState(initial)
  return <ListInput label="Ajouter du matériel" values={values} onChange={setValues} suggestions={suggestions} />
}

describe('ListInput suggestions', () => {
  it('adds a suggestion in one tap and hides it from the suggestions', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Poêle' }))
    expect(screen.getByRole('button', { name: 'Retirer Poêle' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajouter Poêle' })).not.toBeInTheDocument()
  })

  it('does not suggest a value already chosen, whatever the case', () => {
    render(<Harness initial={['four']} />)
    expect(screen.queryByRole('button', { name: 'Ajouter Four' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajouter Wok' })).toBeInTheDocument()
  })

  it('puts a removed value back in the suggestions', async () => {
    render(<Harness initial={['Wok']} />)
    await userEvent.click(screen.getByRole('button', { name: 'Retirer Wok' }))
    expect(screen.getByRole('button', { name: 'Ajouter Wok' })).toBeInTheDocument()
  })

  it('still accepts free text', async () => {
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Ajouter du matériel'), 'Siphon{Enter}')
    expect(screen.getByRole('button', { name: 'Retirer Siphon' })).toBeInTheDocument()
  })
})
