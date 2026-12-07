import { STATUS_LABELS } from '../domain/labels'
import type { Status } from '../domain/types'
import './StatusBadge.css'

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status-badge status-badge--${status}`}>{STATUS_LABELS[status]}</span>
}
