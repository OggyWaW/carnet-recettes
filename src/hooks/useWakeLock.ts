import { useEffect, useState } from 'react'

/**
 * Garde l'écran allumé tant que le composant est monté (API Screen Wake Lock).
 * Le verrou est relâché par le navigateur quand l'onglet est masqué : on le redemande au retour.
 * Navigateur sans support : renvoie false, sans erreur.
 */
export function useWakeLock(): boolean {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const api = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } }).wakeLock
    if (!api) return
    let sentinel: WakeLockSentinel | undefined
    let alive = true

    const request = async () => {
      try {
        sentinel = await api.request('screen')
        if (!alive) return void sentinel.release()
        setActive(true)
        sentinel.addEventListener('release', () => alive && setActive(false))
      } catch {
        setActive(false)
      }
    }
    const onVisible = () => document.visibilityState === 'visible' && void request()

    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release()
    }
  }, [])

  return active
}
