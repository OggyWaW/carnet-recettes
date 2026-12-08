import { useEffect, useState } from 'react'
import { db } from '../data/db'
import { sharePhoto } from '../domain/photo'
import { encodeShare, shareUrl } from '../domain/share'
import type { Recipe } from '../domain/types'

/** Photo réduite pour le lien ; sans photo si elle n'est pas (encore) sur cet appareil ou ne se prépare pas. */
async function linkPhoto(photoId: string | undefined): Promise<Blob | undefined> {
  if (!photoId) return undefined
  try {
    const record = await db.photos.get(photoId)
    return record ? await sharePhoto(record.blob) : undefined
  } catch {
    return undefined
  }
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

/**
 * Bouton rond de la fiche : envoie un lien qui ouvre la recette telle qu'elle est maintenant.
 * Menu de partage du téléphone s'il existe, sinon le lien est copié.
 */
export function ShareButton({ recipe }: { recipe: Recipe }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  // Le message s'efface seul : il est posé sur la photo.
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(''), 4000)
    return () => clearTimeout(t)
  }, [message])

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Lien copié')
    } catch {
      setMessage('Partage impossible. Réessaie.')
    }
  }

  async function onShare() {
    setBusy(true)
    setMessage('')
    try {
      const url = shareUrl(await encodeShare(recipe, await linkPhoto(recipe.photoId)))
      if (typeof navigator.share !== 'function') {
        await copy(url)
        return
      }
      try {
        await navigator.share({ title: recipe.name, text: `Recette : ${recipe.name}`, url })
      } catch (e) {
        // Menu fermé sans partager : rien à dire. Autre refus du navigateur : on copie le lien à la place.
        if (!isAbort(e)) await copy(url)
      }
    } catch {
      setMessage('Partage impossible. Réessaie.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={onShare}
        disabled={busy}
        aria-busy={busy}
        className="round-button recipe-detail__share"
        aria-label="Partager la recette"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
      </button>
      <p role="status" className="recipe-detail__share-status">
        {message}
      </p>
    </>
  )
}
