import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { connect, useSyncStatus, type SyncStatus } from '../sync/controller'
import './SyncBanner.css'

export function SyncBanner() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  // Reconnexion directe depuis le clic (sinon la popup est bloquée). Popup bloquée ou annulée : les Réglages expliquent.
  async function reconnect() {
    setBusy(true)
    try {
      await connect()
    } catch (e) {
      console.error(e)
      navigate('/reglages')
    } finally {
      setBusy(false)
    }
  }

  return <SyncBannerView status={useSyncStatus()} onReconnect={reconnect} busy={busy} />
}

/** Bandeau discret : les données locales restent utilisables, seule la synchro attend. */
export function SyncBannerView({ status, onReconnect, busy = false }: { status: SyncStatus; onReconnect: () => void; busy?: boolean }) {
  if (status.phase !== 'pending' && status.phase !== 'auth-required' && status.phase !== 'error' && status.phase !== 'tracking-unreadable') return null
  return (
    <div role="status" className="sync-banner">
      <span>Synchronisation en attente</span>
      {status.phase === 'auth-required' && (
        <button type="button" className="sync-banner__action" disabled={busy} onClick={onReconnect}>
          Reconnecter OneDrive
        </button>
      )}
      {(status.phase === 'error' || status.phase === 'tracking-unreadable') && <Link to="/reglages">Voir le détail</Link>}
    </div>
  )
}
