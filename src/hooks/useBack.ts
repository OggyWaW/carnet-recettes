import { useNavigate } from 'react-router-dom'

/**
 * Position dans l'historique de l'app, notée par react-router dans history.state.
 * Elle survit au rechargement et reste à 0 après un remplacement de la première page,
 * contrairement à location.key.
 */
function historyIndex(): number {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx
  return typeof idx === 'number' ? idx : 0
}

/**
 * Revient à l'écran précédent de l'app ; sans écran précédent (app ouverte directement sur cette page),
 * remplace l'écran par `fallback` au lieu de quitter l'app. Évite d'empiler fiche → modification → fiche.
 */
export function useBack(fallback: string): () => void {
  const navigate = useNavigate()
  return () => {
    if (historyIndex() > 0) navigate(-1)
    else navigate(fallback, { replace: true })
  }
}
