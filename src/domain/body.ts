import type { Activity, Profile, WeightEntry } from './tracking'
import { addDays } from './week'

export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentaire: 1.2,
  legere: 1.375,
  moderee: 1.55,
  active: 1.725,
  'tres-active': 1.9,
}

export const ACTIVITY_LABELS: Record<Activity, string> = {
  sedentaire: 'Sédentaire',
  legere: 'Légère',
  moderee: 'Modérée',
  active: 'Active',
  'tres-active': 'Très active',
}

/** Écart retiré à la dépense quand le but est de perdre un peu. */
const DEFICIT_KCAL = 400

export const MIN_WEIGHT = 30
export const MAX_WEIGHT = 300

export function isValidWeight(kg: number): boolean {
  return Number.isFinite(kg) && kg >= MIN_WEIGHT && kg <= MAX_WEIGHT
}

/** Pesées non supprimées, de la plus ancienne à la plus récente. */
export function liveWeights(weights: WeightEntry[]): WeightEntry[] {
  return weights.filter((w) => !w.deletedAt).sort((a, b) => a.date.localeCompare(b.date))
}

/** Moyenne des pesées des 7 jours du calendrier qui finissent à `date` (inclus). */
export function weightAverage(weights: WeightEntry[], date: string): number | undefined {
  const from = addDays(date, -6)
  const inWindow = liveWeights(weights).filter((w) => w.date >= from && w.date <= date)
  if (inWindow.length === 0) return undefined
  return inWindow.reduce((sum, w) => sum + w.kg, 0) / inWindow.length
}

/** Moyenne au jour de la dernière pesée moins la moyenne 7 jours plus tôt. */
export function weightTrend(weights: WeightEntry[]): number | undefined {
  const live = liveWeights(weights)
  const last = live.at(-1)
  if (!last) return undefined
  const now = weightAverage(live, last.date)
  const before = weightAverage(live, addDays(last.date, -7))
  if (now === undefined || before === undefined) return undefined
  return Math.round((now - before) * 10) / 10
}

/** Dépense estimée (Mifflin-St Jeor × activité), moins l'écart si le but est de perdre un peu ; arrondie à 50. */
export function computedTarget(profile: Profile | undefined, weights: WeightEntry[], today: string): number | undefined {
  if (!profile?.heightCm || !profile.birthYear || !profile.sex || !profile.activity) return undefined
  const kg = weightAverage(weights, today) ?? liveWeights(weights).at(-1)?.kg
  if (kg === undefined) return undefined
  const age = Number(today.slice(0, 4)) - profile.birthYear
  const rest = 10 * kg + 6.25 * profile.heightCm - 5 * age + (profile.sex === 'homme' ? 5 : -161)
  const target = rest * ACTIVITY_FACTORS[profile.activity] - (profile.goal === 'perdre-un-peu' ? DEFICIT_KCAL : 0)
  return Math.round(target / 50) * 50
}

/** Cible affichée : calculée, chiffre choisi, ou aucune. */
export function activeTarget(
  profile: Profile | undefined,
  weights: WeightEntry[],
  today: string,
): { kcal: number; computed: boolean } | undefined {
  const mode = profile?.kcalTarget.mode ?? 'calc'
  if (mode === 'off') return undefined
  if (mode === 'perso') {
    const value = profile?.kcalTarget.value
    return value ? { kcal: value, computed: false } : undefined
  }
  const kcal = computedTarget(profile, weights, today)
  return kcal === undefined ? undefined : { kcal, computed: true }
}
