import type { Step } from './types'

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`
/** Nombre, borne haute facultative (« 6 à 8 », « 20-25 »), puis unité : h, heure(s), min, minute(s), s, seconde(s). */
const DURATION = new RegExp(
  String.raw`${NUMBER}(?:\s*(?:à|-|–)\s*\d+(?:[.,]\d+)?)?\s*(heures?|h|minutes?|min|secondes?|s)(?:\s*(\d{1,2})(?!\s*(?:heures?|h|min|s)))?(?![\p{L}])`,
  'iu',
)

const SECONDS: Record<string, number> = { h: 3600, heure: 3600, heures: 3600, min: 60, minute: 60, minutes: 60, s: 1, seconde: 1, secondes: 1 }

/**
 * Durée écrite dans une étape (« cuire 8 min », « réfrigérer 2 heures », « 1 h 30 »), en secondes.
 * Pour une fourchette, la durée la plus courte : on vérifie la cuisson à temps. Les quantités {…} sont ignorées.
 */
export function timerFromText(text: string): number | undefined {
  const match = DURATION.exec(text.replace(/\{[^{}]*\}/g, ' '))
  if (!match) return undefined
  const [, value, unit, extraMinutes] = match
  const per = SECONDS[unit.toLowerCase()]
  const total = Number(value.replace(',', '.')) * per + (per === 3600 && extraMinutes ? Number(extraMinutes) * 60 : 0)
  return total > 0 ? Math.round(total) : undefined
}

/** Minuteur d'une étape : celui réglé à la main, sinon la durée lue dans son texte. */
export function stepTimerSec(step: Step): number | undefined {
  return step.timerSec ?? timerFromText(step.text)
}
