import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { db } from '../data/db'
import { addManualEntry, getTracking, saveProfile, saveWeight } from '../data/tracking'
import { Tracking } from './Tracking'

const text = (el: HTMLElement) => el.textContent!.replace(/\s/g, ' ')

function renderTracking() {
  return render(
    <MemoryRouter initialEntries={['/suivi']}>
      <Tracking />
    </MemoryRouter>,
  )
}

describe('Tracking', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 12))
    await db.meta.clear()
    await db.recipes.clear()
  })
  afterEach(() => vi.useRealTimers())

  it('invites to start without weight nor profile, and still shows the week', async () => {
    renderTracking()
    expect(await screen.findByText('Note ton poids pour suivre ta courbe.')).toBeInTheDocument()
    expect(screen.getByText('Remplis ton profil pour avoir une cible')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cette semaine' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Réglages' })).toHaveAttribute('href', '/reglages')
    expect(screen.getByRole('link', { name: /Mon profil/ })).toHaveAttribute('href', '/suivi/profil')
  })

  it('notes a weight with a comma and refuses one out of range', async () => {
    const user = userEvent.setup()
    renderTracking()
    await user.click(screen.getByRole('button', { name: 'Noter mon poids' }))
    await user.type(screen.getByLabelText('Poids (kg)'), '25')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Entre un poids entre 30 et 300 kg.')
    await user.clear(screen.getByLabelText('Poids (kg)'))
    await user.type(screen.getByLabelText('Poids (kg)'), '78,4')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('78,4 kg')).toBeInTheDocument()
    expect(screen.getByText(/aujourd’hui/)).toBeInTheDocument()
    expect((await getTracking()).weights).toMatchObject([{ date: '2026-12-08', kg: 78.4 }])
  })

  it('opens a weigh-in from the curve to change it', async () => {
    const user = userEvent.setup()
    await saveWeight('2026-12-05', 79)
    renderTracking()
    await user.click(await screen.findByRole('button', { name: '79,0 kg le 5 déc.' }))
    expect(screen.getByLabelText('Poids (kg)')).toHaveValue('79')
    expect(screen.getByRole('button', { name: 'Supprimer' })).toBeInTheDocument()
  })

  it('shows the target next to the average, and one bar per day linking to its journal', async () => {
    await saveWeight('2026-12-08', 80)
    await saveProfile({ heightCm: 180, birthYear: 1990, sex: 'homme', activity: 'moderee', goal: 'garder', kcalTarget: { mode: 'calc' } })
    await addManualEntry({ date: '2026-12-07', moment: 'midi', name: 'Plat', values: { kcal: 1980, protein: 85, carbs: 220, fat: 70 } })
    renderTracking()
    await screen.findByText('80,0 kg')
    await vi.waitFor(() => expect(text(screen.getByTestId('week-average'))).toBe('moy. 1 980 / 2 700 kcal'))
    expect(screen.getByText(/cible calculée 2.700 kcal/)).toBeInTheDocument()
    expect(screen.getByText('Protéines 85 g/j · Glucides 220 g/j · Lipides 70 g/j')).toBeInTheDocument()
    const bars = within(screen.getByRole('region', { name: 'Cette semaine' })).getAllByRole('link')
    expect(bars.map((b) => b.getAttribute('href'))).toEqual([
      '/journee/2026-12-07',
      '/journee/2026-12-08',
      '/journee/2026-12-09',
      '/journee/2026-12-10',
      '/journee/2026-12-11',
      '/journee/2026-12-12',
      '/journee/2026-12-13',
    ])
  })

  it('shows no target when it is off, and browses previous weeks', async () => {
    const user = userEvent.setup()
    await saveWeight('2026-12-08', 80)
    await saveProfile({ heightCm: 180, birthYear: 1990, sex: 'homme', activity: 'moderee', goal: 'garder', kcalTarget: { mode: 'off' } })
    await addManualEntry({ date: '2026-12-01', moment: 'midi', name: 'Plat', values: { kcal: 1500 } })
    renderTracking()
    await screen.findByText('80,0 kg')
    await user.click(screen.getByRole('button', { name: 'Semaine précédente' }))
    expect(screen.getByRole('heading', { name: 'Semaine du 30 nov.' })).toBeInTheDocument()
    await vi.waitFor(() => expect(text(screen.getByTestId('week-average'))).toBe('moy. ≈ 1 500 kcal'))
  })

  it('switches the curve period', async () => {
    const user = userEvent.setup()
    await saveWeight('2026-12-08', 80)
    renderTracking()
    await screen.findByText('80,0 kg')
    expect(screen.getByRole('button', { name: '1 mois' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'tout' }))
    expect(screen.getByRole('button', { name: 'tout' })).toHaveAttribute('aria-pressed', 'true')
  })
})
