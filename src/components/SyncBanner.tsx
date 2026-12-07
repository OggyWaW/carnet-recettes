import { Link } from 'react-router-dom'
import { useSyncStatus, type SyncStatus } from '../sync/controller'
import './SyncBanner.css'

export function SyncBanner() {
  return <SyncBannerView status={useSyncStatus()} />
}

/** Bandeau discret : les données locales restent utilisables, seule la synchro attend. */
export function SyncBannerView({ status }: { status: SyncStatus }) {
  if (status.phase !== 'pending' && status.phase !== 'auth-required' && status.phase !== 'error') return null
  return (
    <div role="status" className="sync-banner">
      <span>Synchronisation en attente</span>
      {status.phase === 'auth-required' && <Link to="/reglages">Reconnecter OneDrive</Link>}
      {status.phase === 'error' && <Link to="/reglages">Voir le détail</Link>}
    </div>
  )
}
