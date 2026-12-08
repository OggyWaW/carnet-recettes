import { entryKey, type ShoppingState } from '../domain/shopping'
import type { TrackingState } from '../domain/tracking'
import type { Recipe } from '../domain/types'
import { pruneSlots, type WeekState } from '../domain/week'

/**
 * Fusion « le plus récent gagne », élément par élément.
 * Une suppression est une version comme une autre : elle gagne si elle est plus récente.
 * À égalité, la version locale (premier argument) est gardée, sauf si `sameTime` en décide autrement.
 */
function mergeBy<T extends { updatedAt: string }>(
  local: T[],
  remote: T[],
  key: (item: T) => string,
  sameTime: (local: T, remote: T) => T = (l) => l,
): T[] {
  const result = new Map<string, T>()
  for (const item of remote) result.set(key(item), item)
  for (const item of local) {
    const other = result.get(key(item))
    if (!other || item.updatedAt > other.updatedAt) result.set(key(item), item)
    else if (item.updatedAt === other.updatedAt) result.set(key(item), sameTime(item, other))
  }
  return [...result.values()]
}

/**
 * Deux appareils qui recopient ou figent la même ligne au même horodatage peuvent avoir des valeurs différentes
 * (recette pas encore synchronisée) : les deux gardent alors la même version, la plus grande en JSON.
 */
const sameEverywhere = <T>(local: T, remote: T): T => (JSON.stringify(local) >= JSON.stringify(remote) ? local : remote)

export function mergeRecipes(local: Recipe[], remote: Recipe[]): Recipe[] {
  return mergeBy(local, remote, (r) => r.id)
}

/** Les créneaux trop anciens sont retirés des deux côtés avant la fusion : ils ne reviennent pas de OneDrive. */
export function mergeWeek(local: WeekState, remote: WeekState, today: string): WeekState {
  return { slots: mergeBy(pruneSlots(local.slots, today), pruneSlots(remote.slots, today), (s) => s.id) }
}

export function mergeShopping(local: ShoppingState, remote: ShoppingState): ShoppingState {
  return {
    entries: mergeBy(local.entries, remote.entries, entryKey),
    checked: mergeBy(local.checked, remote.checked, (c) => c.key),
  }
}

/** Suivi : journal et pesées ligne par ligne, profil entier au plus récent. */
export function mergeTracking(local: TrackingState, remote: TrackingState): TrackingState {
  const profile =
    local.profile && remote.profile
      ? local.profile.updatedAt >= remote.profile.updatedAt
        ? local.profile
        : remote.profile
      : (local.profile ?? remote.profile)
  const merged: TrackingState = {
    weights: mergeBy(local.weights, remote.weights, (w) => w.id, sameEverywhere),
    entries: mergeBy(local.entries, remote.entries, (e) => e.id, sameEverywhere),
  }
  return profile ? { ...merged, profile } : merged
}
