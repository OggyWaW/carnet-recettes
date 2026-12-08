import { useEffect, useState } from 'react'
import { syncedAgo } from '../sync/ago'
import { connect, disconnect, replaceTracking, requestSync, useSyncStatus, type SyncStatus } from '../sync/controller'
import './Settings.css'

function statusText(s: SyncStatus, now: number): string {
  switch (s.phase) {
    case 'syncing':
      return 'Synchronisation en cours…'
    case 'ok':
      return s.lastSync ? `À jour : synchronisé ${syncedAgo(s.lastSync, now)}.` : 'À jour.'
    case 'pending':
      return 'Synchronisation en attente. Elle reprendra toute seule.'
    case 'auth-required':
      return 'La connexion à OneDrive a expiré. Reconnecte-toi pour reprendre la synchronisation.'
    case 'tracking-unreadable':
      return 'Le fichier de suivi sur OneDrive est illisible. Tes données de suivi restent sur cet appareil.'
    case 'error':
      return `La synchronisation a échoué : ${s.error ?? 'erreur inconnue'}. Nouvel essai à la prochaine modification.`
    default:
      return ''
  }
}

export function Settings() {
  const status = useSyncStatus()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)

  // Rafraîchit « il y a N min » tant que la page est ouverte. Une synchro plus récente que `now` s'affiche « à l'instant ».
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  // Le fichier distant est perdu : on le demande clairement avant d'écrire.
  async function replace() {
    const ok = window.confirm(
      'Le fichier de suivi sur OneDrive sera remplacé par le profil, les pesées et le journal de cet appareil. Ce qu’il contenait sera perdu. Continuer ?',
    )
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      await replaceTracking()
    } catch (e) {
      setError(`Remplacement impossible (${e instanceof Error ? e.message : String(e)}). Réessaie.`)
    } finally {
      setBusy(false)
    }
  }

  async function act(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      // Popup fermée ou bloquée : on reste sur l'état précédent. Le code MSAL aide à diagnostiquer.
      console.error(e)
      const code = (e as { errorCode?: string }).errorCode ?? (e instanceof Error ? e.message : String(e))
      setError(/user_cancelled|cancel/i.test(code) ? 'Connexion annulée.' : `Connexion impossible (${code}). Réessaie.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page settings">
      <h1 className="page-title">Réglages</h1>

      <section className="settings__card" aria-labelledby="settings-sync">
        <h2 id="settings-sync">Synchronisation OneDrive</h2>
        {status.phase === 'disabled' ? (
          <p>
            La synchronisation OneDrive n’est pas configurée sur cette version de l’app. Tes recettes restent enregistrées sur cet
            appareil.
          </p>
        ) : !status.account ? (
          <>
            <p>
              Connecte ton OneDrive pour retrouver tes recettes et ta liste de courses sur tous tes appareils. L’app n’accède qu’à son
              propre dossier.
            </p>
            <button type="button" className="button-primary" disabled={busy} onClick={() => act(connect)}>
              Connecter OneDrive
            </button>
          </>
        ) : (
          <>
            <p>
              Connecté avec <strong>{status.account}</strong>
            </p>
            <p role="status" className={`settings__status settings__status--${status.phase}`}>
              {statusText(status, now)}
            </p>
            <p className="settings__hint">
              Rien à faire : l’app se synchronise toute seule à l’ouverture, quelques secondes après chaque modification et toutes les
              5 minutes.
            </p>
            <div className="settings__buttons">
              {status.phase === 'auth-required' ? (
                <button type="button" className="button-primary" disabled={busy} onClick={() => act(connect)}>
                  Se reconnecter
                </button>
              ) : (
                <button type="button" className="button-secondary" disabled={busy || status.phase === 'syncing'} onClick={() => requestSync()}>
                  Synchroniser maintenant
                </button>
              )}
              <button type="button" className="button-secondary" disabled={busy} onClick={() => act(disconnect)}>
                Déconnecter
              </button>
            </div>
            {status.phase === 'tracking-unreadable' && (
              <button type="button" className="button-secondary" disabled={busy} onClick={replace}>
                Remplacer par les données de cet appareil
              </button>
            )}
          </>
        )}
        {error && <p className="settings__error">{error}</p>}
      </section>

      <section className="settings__card" aria-labelledby="settings-about">
        <h2 id="settings-about">À propos</h2>
        <p>
          Valeurs nutritionnelles : Table Ciqual 2025, ANSES (
          <a href="https://doi.org/10.5281/zenodo.17550133" target="_blank" rel="noreferrer">
            doi:10.5281/zenodo.17550133
          </a>
          ), sous licence{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          . Valeurs pour 100 g, données à titre indicatif.
        </p>
      </section>
    </main>
  )
}
