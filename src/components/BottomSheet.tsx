import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './BottomSheet.css'

/** Panneau qui monte du bas de l'écran, au-dessus d'un voile ; Échap ou le voile le ferment. */
export function BottomSheet({
  label,
  title,
  tall = false,
  onClose,
  children,
  footer,
}: {
  label: string
  title: ReactNode
  tall?: boolean
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  // Le focus entre dans le panneau (sauf si un champ s'en est déjà chargé) : Échap et le clavier y agissent.
  useEffect(() => {
    if (panel.current && !panel.current.contains(document.activeElement)) panel.current.focus()
  }, [])

  // Échap ferme même si le focus est sorti du panneau (bouton devenu inactif, clic sur le voile…).
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return createPortal(
    <div className="bottom-sheet">
      <div className="bottom-sheet__shade" data-testid="sheet-shade" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className={`bottom-sheet__panel${tall ? ' bottom-sheet__panel--tall' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="bottom-sheet__grab" aria-hidden="true" />
        <div className="bottom-sheet__title">{title}</div>
        <div className="bottom-sheet__body">{children}</div>
        {footer && <div className="bottom-sheet__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
