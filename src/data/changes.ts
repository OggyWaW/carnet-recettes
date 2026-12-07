type Listener = () => void

const listeners = new Set<Listener>()

/** Signale une modification faite par l'utilisateur (la synchro l'écoute ; ses propres écritures ne passent pas ici). */
export function notifyLocalChange(): void {
  for (const l of listeners) l()
}

export function onLocalChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
