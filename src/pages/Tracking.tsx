import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { WeightChart, type WeightRange } from '../components/WeightChart'
import { WeightSheet } from '../components/WeightSheet'
import { useRecipes } from '../data/recipes'
import { useTracking } from '../data/tracking'
import { useWeek } from '../data/week'
import { ACTIVITY_LABELS, activeTarget, liveWeights, weightTrend } from '../domain/body'
import { EMPTY_TRACKING, type Profile, type WeightEntry } from '../domain/tracking'
import { formatGrams, formatKcal, formatKg } from '../domain/trackingFormat'
import { weekSummary } from '../domain/trackingWeek'
import { addDays, EMPTY_WEEK, weekStart } from '../domain/week'
import { useFoods } from '../hooks/useFoods'
import { useToday } from '../hooks/useToday'
import './Tracking.css'

const RANGES: { value: WeightRange; label: string }[] = [
  { value: '1m', label: '1 mois' },
  { value: '3m', label: '3 mois' },
  { value: 'all', label: 'tout' },
]

const shortDay = (date: string) => {
  const d = new Date(`${date}T12:00:00`)
  return `${d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')} ${d.getDate()}`
}
const dayMonth = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

function profileSummary(profile: Profile | undefined, today: string): string | undefined {
  if (!profile?.heightCm || !profile.birthYear || !profile.sex || !profile.activity) return undefined
  const age = Number(today.slice(0, 4)) - profile.birthYear
  return `${profile.heightCm} cm · ${age} ans · ${profile.sex === 'homme' ? 'Homme' : 'Femme'} · activité ${ACTIVITY_LABELS[profile.activity].toLocaleLowerCase('fr')}`
}

export function Tracking() {
  const today = useToday()
  const tracking = useTracking() ?? EMPTY_TRACKING
  const week = useWeek() ?? EMPTY_WEEK
  const recipes = useRecipes()
  const foods = useFoods()
  const [range, setRange] = useState<WeightRange>('1m')
  const [weighing, setWeighing] = useState<{ entry?: WeightEntry } | null>(null)
  const [start, setStart] = useState(() => weekStart(today))

  const weights = liveWeights(tracking.weights)
  const last = weights.at(-1)
  const trend = weightTrend(weights)
  const target = activeTarget(tracking.profile, tracking.weights, today)
  const byId = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const summary = weekSummary(tracking, week, start, today, byId, foods)
  const isThisWeek = start === weekStart(today)
  const scale = Math.max(target?.kcal ?? 0, ...summary.days.map((d) => d.totals.kcal), 1)
  const macroTargets = tracking.profile?.macroTargets
  const profileText = profileSummary(tracking.profile, today)

  const macro = (label: string, value: number, goal?: number) => `${label} ${formatGrams(value)}${goal ? ` / ${formatGrams(goal)}` : ''} g/j`

  return (
    <main className="page tracking">
      <header className="tracking__head">
        <h1 className="page-title">Suivi</h1>
        <Link to="/reglages" className="tracking__settings">
          Réglages
        </Link>
      </header>

      <section className="tracking__card" aria-labelledby="tracking-weight">
        <div className="tracking__row">
          <h2 id="tracking-weight">Poids</h2>
          <button type="button" className="button-primary" onClick={() => setWeighing({})}>
            Noter mon poids
          </button>
        </div>
        {last ? (
          <>
            <p className="tracking__big">
              <strong>{formatKg(last.kg)} kg</strong> {last.date === today ? 'aujourd’hui' : `le ${dayMonth(last.date)}`}
            </p>
            {trend !== undefined && (
              <p className="tracking__muted">
                tendance 7 j : {trend > 0 ? '+' : trend < 0 ? '−' : ''}
                {formatKg(Math.abs(trend))} kg
              </p>
            )}
            <WeightChart weights={weights} range={range} today={today} onSelect={(entry) => setWeighing({ entry })} />
            <div className="tracking__segmented" role="group" aria-label="Période">
              {RANGES.map((r) => (
                <button key={r.value} type="button" aria-pressed={range === r.value} onClick={() => setRange(r.value)}>
                  {r.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="tracking__muted">Note ton poids pour suivre ta courbe.</p>
        )}
      </section>

      <section className="tracking__card" aria-labelledby="tracking-week">
        <div className="tracking__row">
          <h2 id="tracking-week">{isThisWeek ? 'Cette semaine' : `Semaine du ${dayMonth(start)}`}</h2>
          <div className="tracking__week-nav">
            <button type="button" aria-label="Semaine précédente" onClick={() => setStart(addDays(start, -7))}>
              ‹
            </button>
            <button type="button" aria-label="Semaine suivante" onClick={() => setStart(addDays(start, 7))}>
              ›
            </button>
          </div>
        </div>
        <p className="tracking__muted" data-testid="week-average">
          {summary.average
            ? `moy. ${summary.average.approx ? '≈ ' : ''}${formatKcal(summary.average.kcal)}${target ? ` / ${formatKcal(target.kcal)}` : ''} kcal`
            : 'Pas encore de journée complète cette semaine.'}
        </p>
        <ul className="tracking__bars">
          {summary.days.map((d) => (
            <li key={d.date}>
              <Link to={`/journee/${d.date}`} className={`tracking__bar${d.planned ? ' tracking__bar--planned' : ''}`}>
                <span className="tracking__bar-day">{shortDay(d.date)}</span>
                <span className="tracking__bar-track" aria-hidden="true">
                  <span style={{ width: `${(d.totals.kcal / scale) * 100}%` }} />
                </span>
                <span className="tracking__bar-value">
                  {d.totals.eaten ? `${d.totals.approx ? '≈ ' : ''}${formatKcal(d.totals.kcal)}` : ''}
                  {d.planned && d.totals.eaten ? ' prévu' : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {summary.average && (
          <p className="tracking__muted">
            {macro('Protéines', summary.average.protein, macroTargets?.protein)} · {macro('Glucides', summary.average.carbs, macroTargets?.carbs)} ·{' '}
            {macro('Lipides', summary.average.fat, macroTargets?.fat)}
          </p>
        )}
      </section>

      <Link to="/suivi/profil" className="tracking__card tracking__profile">
        <span>
          <strong>Mon profil</strong>
          <span className="tracking__muted">
            {profileText ?? 'Remplis ton profil pour avoir une cible'}
            {target && ` · cible ${target.computed ? 'calculée ' : ''}${formatKcal(target.kcal)} kcal`}
          </span>
        </span>
        <span aria-hidden="true">›</span>
      </Link>

      {weighing && <WeightSheet entry={weighing.entry} today={today} onClose={() => setWeighing(null)} />}
    </main>
  )
}
