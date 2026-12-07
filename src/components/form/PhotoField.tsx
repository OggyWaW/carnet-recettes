import { useEffect, useMemo, useState } from 'react'
import { resizePhoto } from '../../domain/photo'
import { usePhotoUrl } from '../../hooks/usePhotoUrl'

interface Props {
  photoId: string | undefined
  /** undefined : pas de changement ; null : photo retirée ; Blob : nouvelle photo. */
  pending: Blob | null | undefined
  onChange: (pending: Blob | null | undefined) => void
}

export function PhotoField({ photoId, pending, onChange }: Props) {
  const storedUrl = usePhotoUrl(photoId)
  const pendingUrl = useMemo(() => (pending ? URL.createObjectURL(pending) : undefined), [pending])
  useEffect(() => () => {
    if (pendingUrl) URL.revokeObjectURL(pendingUrl)
  }, [pendingUrl])
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const url = pending === null ? undefined : (pendingUrl ?? storedUrl)

  return (
    <div className="photo-field">
      {url ? <img src={url} alt="Photo du plat" /> : <div className="photo-field__empty" aria-hidden="true" />}
      <div className="photo-field__actions">
        <label className="button-secondary photo-field__pick">
          {busy ? 'Préparation…' : url ? 'Changer la photo' : 'Ajouter une photo'}
          <input
            type="file"
            accept="image/*"
            className="visually-hidden"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              setError(undefined)
              setBusy(true)
              try {
                onChange(await resizePhoto(file))
              } catch {
                setError('Cette image ne peut pas être lue. Choisis une photo JPEG ou PNG.')
              } finally {
                setBusy(false)
              }
            }}
          />
        </label>
        {url && (
          <button type="button" className="button-link" onClick={() => onChange(photoId ? null : undefined)}>
            Retirer la photo
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
