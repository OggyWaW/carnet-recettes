import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Revient à l'écran précédent de l'app ; ouvert directement (lien, rechargement sans historique),
 * remplace l'écran par `fallback`. Évite d'empiler fiche → modification → fiche dans l'historique.
 */
export function useBack(fallback: string): () => void {
  const navigate = useNavigate()
  const location = useLocation()
  return () => {
    if (location.key !== 'default') navigate(-1)
    else navigate(fallback, { replace: true })
  }
}
