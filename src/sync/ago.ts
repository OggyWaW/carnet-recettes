const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

/** Ancienneté de la dernière synchro, en clair : « il y a 2 min », « le 4 déc. 2026, 12:00 ». */
export function syncedAgo(lastSync: string, now: number): string {
  const t = Date.parse(lastSync)
  const ms = Math.max(0, now - t)
  if (ms < MIN) return 'à l’instant'
  if (ms < HOUR) return `il y a ${Math.floor(ms / MIN)} min`
  if (ms < DAY) return `il y a ${Math.floor(ms / HOUR)} h`
  return `le ${dateTime.format(new Date(t))}`
}
