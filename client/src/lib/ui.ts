import { ApiError } from '../api/client'
import { useToastsStore } from '../stores/toasts'

/** Lance une action « fire-and-forget » : toast l'erreur sauf 401 (géré globalement). */
export function fire(promise: Promise<unknown>): void {
  promise.catch((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) return
    const message = err instanceof Error ? err.message : 'Une erreur est survenue.'
    useToastsStore().error(`Échec de l'enregistrement : ${message}`)
  })
}

/** Inclinaison stable par widget, entre -1,2° et +1,2°. */
export function tiltFor(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0
  }
  const unit = (Math.abs(hash) % 1000) / 1000
  return -1.2 + unit * 2.4
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return 'Une erreur est survenue.'
}
