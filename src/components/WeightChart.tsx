import { weightAverage } from '../domain/body'
import type { WeightEntry } from '../domain/tracking'
import { formatKg } from '../domain/trackingFormat'
import { addDays } from '../domain/week'
import './WeightChart.css'

export type WeightRange = '1m' | '3m' | 'all'

const W = 320
const H = 140
const PAD = { left: 30, right: 10, top: 10, bottom: 20 }

const dayNumber = (date: string) => Math.round(Date.parse(`${date}T12:00:00Z`) / 86_400_000)
const shortDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

/** Pesées en points, moyenne des 7 derniers jours en ligne. Toucher un point permet de le modifier. */
export function WeightChart({
  weights,
  range,
  today,
  onSelect,
}: {
  /** Pesées non supprimées, triées par date. */
  weights: WeightEntry[]
  range: WeightRange
  today: string
  onSelect: (entry: WeightEntry) => void
}) {
  const from = range === '1m' ? addDays(today, -30) : range === '3m' ? addDays(today, -91) : (weights[0]?.date ?? today)
  const shown = weights.filter((w) => w.date >= from)
  if (shown.length === 0) return <p className="weight-chart__empty">Aucune pesée sur cette période.</p>

  const x0 = dayNumber(from)
  const span = Math.max(1, dayNumber(today) - x0)
  const kgs = shown.map((w) => w.kg)
  const low = Math.floor(Math.min(...kgs) - 0.5)
  const high = Math.ceil(Math.max(...kgs) + 0.5)
  const x = (date: string) => PAD.left + ((dayNumber(date) - x0) / span) * (W - PAD.left - PAD.right)
  const y = (kg: number) => PAD.top + ((high - kg) / (high - low)) * (H - PAD.top - PAD.bottom)
  const average = shown.map((w) => `${x(w.date).toFixed(1)},${y(weightAverage(weights, w.date)!).toFixed(1)}`).join(' ')

  return (
    <svg className="weight-chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Courbe du poids">
      <line className="weight-chart__axis" x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} />
      <text className="weight-chart__label" x={PAD.left - 4} y={y(high) + 4} textAnchor="end">
        {high}
      </text>
      <text className="weight-chart__label" x={PAD.left - 4} y={y(low) + 4} textAnchor="end">
        {low}
      </text>
      <text className="weight-chart__label" x={PAD.left} y={H - 4}>
        {shortDate(from)}
      </text>
      <text className="weight-chart__label" x={W - PAD.right} y={H - 4} textAnchor="end">
        {shortDate(today)}
      </text>
      {shown.length > 1 && <polyline className="weight-chart__average" points={average} />}
      {shown.map((w) => (
        <g
          key={w.id}
          className="weight-chart__point"
          role="button"
          tabIndex={0}
          aria-label={`${formatKg(w.kg)} kg le ${shortDate(w.date)}`}
          onClick={() => onSelect(w)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onSelect(w)
            }
          }}
        >
          {/* Cible plus large que le point, pour le doigt. */}
          <circle cx={x(w.date)} cy={y(w.kg)} r={12} className="weight-chart__hit" />
          <circle cx={x(w.date)} cy={y(w.kg)} r={3.5} />
        </g>
      ))}
    </svg>
  )
}
