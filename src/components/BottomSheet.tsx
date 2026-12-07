import type { ReactNode } from 'react'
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
  return createPortal(
    <div className="bottom-sheet">
      <div className="bottom-sheet__shade" data-testid="sheet-shade" onClick={onClose} />
      <div
        className={`bottom-sheet__panel${tall ? ' bottom-sheet__panel--tall' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          }
        }}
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
