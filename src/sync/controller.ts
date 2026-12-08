import { useSyncExternalStore } from 'react'
import { onLocalChange } from '../data/changes'
import { db } from '../data/db'
import { currentAccount, getToken, signIn, signOut, syncConfigured } from './auth'
import { replaceRemoteTracking, syncNow } from './sync'

/**
 * - disabled : app construite sans identifiant Microsoft
 * - signed-out : aucun compte connecté sur cet appareil
 * - pending : hors ligne, conflit ou erreur passagère, nouvel essai automatique
 * - auth-required : connexion expirée, l'utilisateur doit se reconnecter
 * - tracking-unreadable : suivi.json illisible sur OneDrive, jamais écrasé sans l'accord de l'utilisateur
 */
export type SyncPhase = 'disabled' | 'signed-out' | 'syncing' | 'ok' | 'pending' | 'auth-required' | 'tracking-unreadable' | 'error'

export interface SyncStatus {
  phase: SyncPhase
  account?: string
  lastSync?: string
  error?: string
}

const AFTER_CHANGE_MS = 2000
const PERIOD_MS = 5 * 60 * 1000
const RETRY_MS = 30 * 1000

let status: SyncStatus = { phase: syncConfigured ? 'signed-out' : 'disabled' }
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined
let running = false
let again = false

function set(next: Partial<SyncStatus>) {
  status = { ...status, ...next }
  for (const l of listeners) l()
}

export function getSyncStatus(): SyncStatus {
  return status
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    getSyncStatus,
  )
}

const signedIn = () => Boolean(status.account)

/** Programme une synchro ; un nouvel appel repousse la précédente (regroupe les modifications rapprochées). */
export function requestSync(delayMs = 0): void {
  if (!signedIn()) return
  clearTimeout(timer)
  timer = setTimeout(() => void run(), delayMs)
}

async function run(): Promise<void> {
  if (running) {
    again = true
    return
  }
  running = true
  set({ phase: 'syncing', error: undefined })
  try {
    const result = await syncNow(getToken)
    if (result === 'ok') {
      const row = await db.meta.get('lastSync')
      set({ phase: 'ok', lastSync: row?.value as string })
    } else if (result === 'tracking-unreadable') {
      // Pas de nouvel essai rapproché : le fichier reste illisible tant que l'utilisateur ne le remplace pas.
      set({ phase: 'tracking-unreadable' })
    } else if (result === 'auth-required') {
      set({ phase: 'auth-required' })
    } else {
      set({ phase: 'pending' })
      // Hors ligne, l'événement « online » relance aussi ; ce nouvel essai couvre les erreurs passagères de connexion.
      requestSync(RETRY_MS)
    }
  } catch (e) {
    set({ phase: 'error', error: e instanceof Error ? e.message : String(e) })
  } finally {
    running = false
    if (again) {
      again = false
      requestSync()
    }
  }
}

/** Démarre la synchro automatique : au lancement, au retour en ligne, après modification, toutes les 5 min. */
export function startSync(): () => void {
  if (!syncConfigured) return () => {}
  let alive = true
  void (async () => {
    const [account, last] = await Promise.all([currentAccount(), db.meta.get('lastSync')])
    if (!alive) return
    set({ account: account?.username, lastSync: last?.value as string | undefined, phase: account ? 'syncing' : 'signed-out' })
    requestSync()
  })()

  const onOnline = () => requestSync()
  const onVisible = () => document.visibilityState === 'visible' && requestSync()
  const offChange = onLocalChange(() => {
    if (signedIn() && !navigator.onLine) set({ phase: 'pending' })
    requestSync(AFTER_CHANGE_MS)
  })
  const interval = setInterval(() => document.visibilityState === 'visible' && requestSync(), PERIOD_MS)
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    alive = false
    offChange()
    clearInterval(interval)
    clearTimeout(timer)
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** Connexion depuis un clic, puis première synchro immédiate. */
export async function connect(): Promise<void> {
  const account = await signIn()
  set({ account: account.username, phase: 'syncing' })
  requestSync()
}

export async function disconnect(): Promise<void> {
  clearTimeout(timer)
  await signOut()
  set({ account: undefined, phase: 'signed-out', error: undefined })
}

/** Remplace suivi.json par le suivi de cet appareil, puis resynchronise. */
export async function replaceTracking(): Promise<void> {
  await replaceRemoteTracking(getToken)
  requestSync()
}
