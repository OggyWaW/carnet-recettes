import { useEffect } from 'react'
import { runJournalCopy } from '../data/tracking'
import { useToday } from './useToday'

/** Recopie les repas prévus des jours passés dans le journal : au lancement et à chaque changement de jour. */
export function useJournalCopy(): void {
  const today = useToday()
  useEffect(() => {
    runJournalCopy(today).catch(() => {
      /* Sans table des aliments (hors ligne au premier lancement), la recopie attend la prochaine fois. */
    })
  }, [today])
}
