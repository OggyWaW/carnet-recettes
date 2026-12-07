import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BottomSheet } from './BottomSheet'

describe('BottomSheet', () => {
  it('is a labelled dialog that closes with Escape and with the shade', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(
      <BottomSheet label="Choisir" title="Lundi 7 · soir" onClose={onClose} footer={<p>pied</p>}>
        <button type="button">dedans</button>
      </BottomSheet>,
    )
    const sheet = screen.getByRole('dialog', { name: 'Choisir' })
    expect(sheet).toHaveAttribute('aria-modal', 'true')
    expect(within(sheet).getByText('Lundi 7 · soir')).toBeInTheDocument()
    expect(within(sheet).getByText('pied')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'dedans' }))
    expect(onClose).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    await user.click(screen.getByTestId('sheet-shade'))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('makes the page behind inert while open', () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)
    onTestFinished(() => root.remove())
    const { unmount } = render(
      <BottomSheet label="Choisir" title="Titre" onClose={() => {}}>
        <p>dedans</p>
      </BottomSheet>,
    )
    expect(root.inert).toBe(true)
    unmount()
    expect(root.inert).toBe(false)
  })
})
