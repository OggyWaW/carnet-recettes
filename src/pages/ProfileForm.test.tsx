import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db } from '../data/db'
import { getTracking, saveWeight } from '../data/tracking'
import { ProfileForm } from './ProfileForm'

const computed = () => screen.getByTestId('computed-target').textContent!.replace(/\s/g, ' ')

function renderForm() {
  return render(
    <MemoryRouter initialEntries={['/suivi/profil']}>
      <Routes>
        <Route path="/suivi/profil" element={<ProfileForm />} />
        <Route path="/suivi" element={<p>Suivi</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Taille (cm)'), '180')
  await user.type(screen.getByLabelText('Année de naissance'), '1990')
  await user.click(screen.getByRole('radio', { name: 'Homme' }))
  await user.selectOptions(screen.getByLabelText('Activité'), 'Modérée')
}

describe('ProfileForm', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12))
    await db.meta.clear()
  })
  afterEach(() => vi.useRealTimers())

  it('asks for a weight before computing a target', async () => {
    renderForm()
    await screen.findByLabelText('Taille (cm)')
    expect(computed()).toBe('Note ton poids pour calculer ta cible.')
  })

  it('computes the target live, saves the profile and goes back to Suivi', async () => {
    const user = userEvent.setup()
    await saveWeight('2026-12-08', 80)
    renderForm()
    await fill(user)
    expect(computed()).toBe('2 700 kcal')
    await user.click(screen.getByRole('radio', { name: 'Perdre un peu' }))
    expect(computed()).toBe('2 300 kcal')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Suivi')).toBeInTheDocument()
    expect((await getTracking()).profile).toMatchObject({
      heightCm: 180,
      birthYear: 1990,
      sex: 'homme',
      activity: 'moderee',
      goal: 'perdre-un-peu',
      kcalTarget: { mode: 'calc' },
    })
  })

  it('needs a number for « Mon chiffre », and keeps optional macro targets', async () => {
    const user = userEvent.setup()
    renderForm()
    await screen.findByLabelText('Taille (cm)')
    await user.click(screen.getByRole('radio', { name: 'Mon chiffre' }))
    const save = screen.getByRole('button', { name: 'Enregistrer' })
    expect(save).toBeDisabled()
    await user.type(screen.getByLabelText('Ma cible (kcal)'), '1900')
    await user.type(screen.getByLabelText('Protéines (g)'), '120')
    await user.click(save)
    await screen.findByText('Suivi')
    expect((await getTracking()).profile).toMatchObject({ kcalTarget: { mode: 'perso', value: 1900 }, macroTargets: { protein: 120 } })
  })

  it('turns the target off', async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(await screen.findByRole('radio', { name: 'Pas de cible' }))
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await screen.findByText('Suivi')
    expect((await getTracking()).profile?.kcalTarget).toEqual({ mode: 'off' })
  })

  it('refuses a height or a birth year out of range', async () => {
    const user = userEvent.setup()
    renderForm()
    await user.type(await screen.findByLabelText('Année de naissance'), '85')
    expect(screen.getByRole('alert')).toHaveTextContent('L’année de naissance doit être entre 1900 et 2026, sur 4 chiffres.')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    await user.clear(screen.getByLabelText('Année de naissance'))
    await user.type(screen.getByLabelText('Année de naissance'), '1985')
    await user.type(screen.getByLabelText('Taille (cm)'), '18')
    expect(screen.getByRole('alert')).toHaveTextContent('La taille doit être entre 100 et 250 cm.')
    await user.type(screen.getByLabelText('Taille (cm)'), '0')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
  })
})
