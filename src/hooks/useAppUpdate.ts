import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

/** Pages où un rechargement ferait perdre une saisie ou des minuteurs. */
const BUSY_PAGE = /^\/nouvelle$|\/(cuisine|modifier)$/

/** Recharge l'app quand une nouvelle version a été installée, hors des pages occupées. */
export function useAppUpdate(reload: () => void = () => window.location.reload()) {
  const { pathname } = useLocation()
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    // À la première installation, il n'y a pas d'ancienne version à remplacer.
    let installed = Boolean(sw.controller)
    const onChange = () => {
      if (installed) setPending(true)
      installed = true
    }
    // L'app installée reste souvent en mémoire : on vérifie à chaque retour au premier plan.
    const check = () => {
      if (document.visibilityState !== 'visible') return
      sw.getRegistration()
        .then((registration) => registration?.update())
        .catch(() => {}) // hors ligne : on réessaiera
    }
    sw.addEventListener('controllerchange', onChange)
    document.addEventListener('visibilitychange', check)
    return () => {
      sw.removeEventListener('controllerchange', onChange)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  useEffect(() => {
    if (pending && !BUSY_PAGE.test(pathname)) reload()
  }, [pending, pathname, reload])
}
