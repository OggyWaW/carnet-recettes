/**
 * Horodatage ISO strictement postérieur au précédent : la synchro garde la version
 * au plus grand updatedAt, deux modifications rapprochées ne doivent pas être à égalité.
 */
export function nextTimestamp(previous?: string, now = Date.now()): string {
  const prev = previous ? Date.parse(previous) : -Infinity
  return new Date(Math.max(now, prev + 1)).toISOString()
}
