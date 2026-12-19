/**
 * Geste d'appui long réutilisable (tactile).
 *
 * - `arm` est appelé une fois le délai écoulé sans mouvement significatif :
 *   c'est le moment où l'appelant peut commencer un déplacement.
 * - `move` suit les déplacements après l'armement.
 * - `release` est appelé au relâchement (ou à l'annulation) après l'armement.
 * - `cancel` est appelé si le geste est interrompu avant l'armement
 *   (mouvement trop important, second doigt, `pointercancel`).
 */

/* ---------- Reconnaissance d'un menu contextuel natif déclenché au doigt ---------- */

let touchPointersDown = 0
let touchRecentUntil = 0

/** À appeler au pointerdown (capture) des widgets pour repérer les gestes tactiles. */
export function noteTouchDown(event: PointerEvent): void {
  if (event.pointerType !== 'touch') return
  touchPointersDown++
}

function noteTouchUp(event: PointerEvent): void {
  if (event.pointerType !== 'touch') return
  touchPointersDown = Math.max(0, touchPointersDown - 1)
  touchRecentUntil = performance.now() + 500
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerup', noteTouchUp, true)
  window.addEventListener('pointercancel', noteTouchUp, true)
}

/**
 * Vrai si l'événement `contextmenu` provient d'un appui long tactile (le
 * navigateur peut l'émettre pendant/juste après le geste) : dans ce cas on
 * l'empêche sans ouvrir notre menu, qui est géré par `startLongPress`.
 */
export function isTouchContextMenu(): boolean {
  return touchPointersDown > 0 || performance.now() < touchRecentUntil
}

export interface LongPressCallbacks {
  arm: (event: PointerEvent) => void
  move?: (event: PointerEvent) => void
  release?: (event: PointerEvent | null, moved: boolean) => void
  cancel?: () => void
}

export interface LongPressOptions {
  delayMs?: number
  tolerance?: number
}

export function startLongPress(
  startEvent: PointerEvent,
  callbacks: LongPressCallbacks,
  options: LongPressOptions = {},
): void {
  const delayMs = options.delayMs ?? 420
  const tolerance = options.tolerance ?? 8
  const pointerId = startEvent.pointerId
  const startX = startEvent.clientX
  const startY = startEvent.clientY
  let lastX = startX
  let lastY = startY
  let armed = false
  let timer: number | undefined

  function distance(x: number, y: number): number {
    return Math.hypot(x - startX, y - startY)
  }

  function cleanup(): void {
    window.clearTimeout(timer)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onPointerCancel)
    window.removeEventListener('pointerdown', onOtherPointerDown, true)
  }

  function onMove(event: PointerEvent): void {
    if (event.pointerId !== pointerId) return
    lastX = event.clientX
    lastY = event.clientY
    if (!armed) {
      if (distance(lastX, lastY) > tolerance) {
        cleanup()
        callbacks.cancel?.()
      }
      return
    }
    callbacks.move?.(event)
  }

  function onUp(event: PointerEvent): void {
    if (event.pointerId !== pointerId) return
    if (!armed) {
      cleanup()
      callbacks.cancel?.()
      return
    }
    const moved = distance(event.clientX, event.clientY) > tolerance
    cleanup()
    callbacks.release?.(event, moved)
  }

  function onPointerCancel(event: PointerEvent): void {
    if (event.pointerId !== pointerId) return
    cleanup()
    if (armed) callbacks.release?.(null, true)
    else callbacks.cancel?.()
  }

  function onOtherPointerDown(event: PointerEvent): void {
    if (event.pointerId === pointerId) return
    cleanup()
    if (armed) callbacks.release?.(null, true)
    else callbacks.cancel?.()
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onPointerCancel)
  window.addEventListener('pointerdown', onOtherPointerDown, true)

  timer = window.setTimeout(() => {
    armed = true
    callbacks.arm(startEvent)
  }, delayMs)
}
