import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { CURRY } from '../domain/__fixtures__/curry'
import { FOODS } from '../domain/__fixtures__/foods'
import { resetFoodsCache } from '../data/foods'
import { encodeShare } from '../domain/share'
import { setHistoryIndex } from '../test/history'
import { SharedRecipe } from './SharedRecipe'

const rows = FOODS.map((f) => [f.code, f.name, f.group, f.kcal, f.protein, f.carbs, f.fat])

function renderShared(data: string) {
  return render(
    <MemoryRouter initialEntries={[`/partage/${data}`]}>
      <Routes>
        <Route path="/partage/:data" element={<SharedRecipe />} />
        <Route path="/partage/:data/cuisine" element={<SharedRecipe cooking />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('SharedRecipe', () => {
  beforeEach(() => {
    resetFoodsCache()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => rows }))
    URL.createObjectURL = vi.fn(() => 'blob:test')
    URL.revokeObjectURL = vi.fn()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    setHistoryIndex(0)
  })

  it('shows the shared recipe read-only, without the app chrome', async () => {
    renderShared(await encodeShare(CURRY))
    expect(await screen.findByRole('heading', { level: 1, name: CURRY.name })).toBeInTheDocument()
    expect(screen.getByText(CURRY.steps[1].text)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mode cuisine' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retour' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Modifier la recette' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Partager la recette' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Planifier' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ajouter aux courses' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remettre dans le catalogue' })).toBeNull()
  })

  it('shows the photo from the link', async () => {
    const webp = new Blob([new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 1])])
    renderShared(await encodeShare(CURRY, webp))
    expect(await screen.findByRole('img', { name: `Photo : ${CURRY.name}` })).toHaveAttribute('src', 'blob:test')
  })

  it('opens the cooking mode and comes back to the shared page', async () => {
    const user = userEvent.setup()
    renderShared(await encodeShare(CURRY))
    await user.click(await screen.findByRole('link', { name: 'Mode cuisine' }))
    expect(await screen.findByText(`Étape 1 sur ${CURRY.steps.length}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quitter le mode cuisine' }))
    expect(await screen.findByRole('heading', { level: 1, name: CURRY.name })).toBeInTheDocument()
  })

  it('says the link is incomplete when the data is cut', async () => {
    const data = await encodeShare(CURRY)
    renderShared(data.slice(0, Math.floor(data.length / 2)))
    expect(await screen.findByText('Ce lien de recette est incomplet. Demande à la personne de te le renvoyer.')).toBeInTheDocument()
  })
})
