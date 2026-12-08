import { dayLines, dayTotals, type DayTotals, type TrackingState } from './tracking'
import type { Food, Recipe } from './types'
import { weekDays, type WeekState } from './week'

export interface WeekDaySummary {
  date: string
  totals: DayTotals
  /** Jour passé avec au moins un repas mangé : il entre dans la moyenne. */
  counted: boolean
  /** Jour à venir : ce qui est prévu, pas ce qui est mangé. */
  planned: boolean
}

export interface WeekSummary {
  days: WeekDaySummary[]
  /** Moyenne par jour compté ; absente si aucun jour ne compte. */
  average?: { kcal: number; protein: number; carbs: number; fat: number; approx: boolean }
}

/** Les 7 jours à partir de `start` (un lundi), et la moyenne des jours passés où l'on a mangé. */
export function weekSummary(
  state: TrackingState,
  week: WeekState,
  start: string,
  today: string,
  recipes: Map<string, Recipe>,
  foods: Map<string, Food> | undefined,
): WeekSummary {
  const days = weekDays(start).map((date) => {
    const totals = dayTotals(dayLines(state, week, date, recipes, foods))
    return { date, totals, counted: date < today && totals.eaten, planned: date > today }
  })
  const counted = days.filter((d) => d.counted)
  if (counted.length === 0) return { days }
  const mean = (key: 'kcal' | 'protein' | 'carbs' | 'fat') => counted.reduce((sum, d) => sum + d.totals[key], 0) / counted.length
  return {
    days,
    average: { kcal: mean('kcal'), protein: mean('protein'), carbs: mean('carbs'), fat: mean('fat'), approx: counted.some((d) => d.totals.approx) },
  }
}
