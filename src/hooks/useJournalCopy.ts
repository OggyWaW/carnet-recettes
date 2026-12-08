import { useEffect } from 'react'
import { runJournalCopy } from '../data/tracking'
import { currentAccount, syncConfigured } from '../sync/auth'
import { useToday } from './useToday'

/**
 * Sans compte OneDrive, recopie les repas prévus des jours passés dans le journal : au lancement et à chaque changement de jour.
 * Avec un compte, la recopie se fait seulement pendant la synchro, après réception du planning et des recettes
 * des autres appareils : recopier un planning pas encore à jour ferait revenir un repas retiré ailleurs.
 */
export function useJournalCopy(): void {
  const today = useToday()
  useEffect(() => {
    const run = async () => {
      if (syncConfigured && (await currentAccount())) return
      await runJournalCopy(today)
    }
    run().catch(() => {
      /* Sans table des aliments (hors ligne au premier lancement), la recopie attend la prochaine fois. */
    })
  }, [today])
}
