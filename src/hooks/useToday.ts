import { useEffect, useState } from 'react'
import { localDate } from '../domain/week'

/**
 * Jour local, relu quand l'appli revient au premier plan : une appli installée
 * laissée ouverte dimanche soir et rouverte lundi passe bien à lundi.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => localDate(new Date()))
  useEffect(() => {
    const refresh = () => setToday(localDate(new Date()))
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return today
}
