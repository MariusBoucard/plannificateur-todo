import { ref, watch } from 'vue'
import type { Layout, Widget } from '../../../shared/types'
import { BOARD_H, BOARD_W, viewport } from './viewport'
import { useBoardStore } from '../stores/board'
import { fire } from './ui'
import { isTouchContextMenu, noteTouchDown, startLongPress } from './longPress'

const MIN_W: Record<Widget['type'], number> = { note: 240, incremental: 260 }
const MIN_H: Record<Widget['type'], number> = { note: 160, incremental: 240 }
const MAX_SIZE = 2000
/** Déplacement minimal (en px écran) avant d'appliquer le glisser tactile. */
const TOUCH_DEAD_ZONE = 2

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

export interface WidgetTransformOptions {
  /** Appui long tactile relâché sans déplacement : ouvrir le menu contextuel. */
  onLongPressMenu?: (event: PointerEvent) => void
}

export function useWidgetTransform(
  getWidget: () => Widget,
  options: WidgetTransformOptions = {},
) {
  const board = useBoardStore()
  const layout = ref<Layout>({ ...getWidget().layout })
  const dragging = ref(false)
  const resizing = ref(false)

  let mode: 'move' | 'resize' = 'move'
  let dragStart = { cx: 0, cy: 0, layout: { ...layout.value } }

  watch(
    () => getWidget().layout,
    (next) => {
      if (!dragging.value) layout.value = { ...next }
    },
    { deep: true },
  )

  /** Met le widget au premier plan au pointerdown (si nécessaire). */
  function onRootPointerDown(e: PointerEvent): void {
    noteTouchDown(e)
    const widget = getWidget()
    if (widget.layout.z >= board.maxZ) return
    board.bringToFront(widget.id)
  }

  function applyDrag(e: PointerEvent): void {
    if (!dragging.value) return
    const widget = getWidget()
    const zoom = viewport.zoom || 1
    const dx = (e.clientX - dragStart.cx) / zoom
    const dy = (e.clientY - dragStart.cy) / zoom
    const base = dragStart.layout

    if (mode === 'move') {
      layout.value = {
        ...layout.value,
        x: clamp(Math.round(base.x + dx), 0, BOARD_W - base.width),
        y: clamp(Math.round(base.y + dy), 0, BOARD_H - base.height),
      }
    } else {
      const minW = MIN_W[widget.type]
      const minH = MIN_H[widget.type]
      const maxW = Math.max(minW, Math.min(MAX_SIZE, BOARD_W - base.x))
      const maxH = Math.max(minH, Math.min(MAX_SIZE, BOARD_H - base.y))
      layout.value = {
        ...layout.value,
        width: clamp(Math.round(base.width + dx), minW, maxW),
        height: clamp(Math.round(base.height + dy), minH, maxH),
      }
    }
  }

  function hasMoved(): boolean {
    const next = layout.value
    const prev = dragStart.layout
    return (
      next.x !== prev.x ||
      next.y !== prev.y ||
      next.width !== prev.width ||
      next.height !== prev.height
    )
  }

  function commitDrag(): void {
    if (!hasMoved()) return
    fire(board.updateLayout(getWidget().id, { ...layout.value }))
  }

  /* ---------- Souris / stylet : glisser immédiat (comportement desktop inchangé) ---------- */

  function onMouseMove(e: PointerEvent): void {
    applyDrag(e)
  }

  function onMouseUp(): void {
    if (!dragging.value) return
    dragging.value = false
    resizing.value = false
    window.removeEventListener('pointermove', onMouseMove)
    window.removeEventListener('pointerup', onMouseUp)
    window.removeEventListener('pointercancel', onMouseUp)
    commitDrag()
  }

  function begin(e: PointerEvent, m: 'move' | 'resize'): void {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const widget = getWidget()
    mode = m
    dragging.value = true
    resizing.value = m === 'resize'
    const base = { ...widget.layout }
    dragStart = { cx: e.clientX, cy: e.clientY, layout: base }
    layout.value = { ...base }
    window.addEventListener('pointermove', onMouseMove)
    window.addEventListener('pointerup', onMouseUp)
    window.addEventListener('pointercancel', onMouseUp)
  }

  /* ---------- Tactile : appui long = armer le glisser, relâcher sans bouger = menu ---------- */

  function startTouchDrag(e: PointerEvent): void {
    e.preventDefault()
    e.stopPropagation()
    const widget = getWidget()
    mode = 'move'
    let armed = false

    startLongPress(e, {
      arm: () => {
        armed = true
        dragging.value = true
        // La base est lue à l'armement : rien n'a bougé avant.
        const base = { ...widget.layout }
        dragStart = { cx: e.clientX, cy: e.clientY, layout: base }
        layout.value = { ...base }
        navigator.vibrate?.(12)
      },
      move: (ev) => {
        if (Math.hypot(ev.clientX - dragStart.cx, ev.clientY - dragStart.cy) <= TOUCH_DEAD_ZONE) {
          return
        }
        applyDrag(ev)
      },
      release: (ev, moved) => {
        if (!armed) return
        armed = false
        dragging.value = false
        if (!ev || !moved) {
          // Pas de déplacement : on restaure et on ouvre le menu au point de relâchement.
          layout.value = { ...dragStart.layout }
          if (ev) options.onLongPressMenu?.(ev)
          return
        }
        commitDrag()
      },
      cancel: () => {
        if (!armed) return
        armed = false
        dragging.value = false
        layout.value = { ...dragStart.layout }
      },
    })
  }

  function onMoveStart(e: PointerEvent): void {
    if (e.pointerType === 'touch') startTouchDrag(e)
    else begin(e, 'move')
  }

  /** Sur le papier d'un post-it : seul l'appui long tactile déclenche le déplacement. */
  function onSurfacePress(e: PointerEvent): void {
    if (e.pointerType === 'touch') startTouchDrag(e)
  }

  function onResizeStart(e: PointerEvent): void {
    begin(e, 'resize')
  }

  return {
    layout,
    dragging,
    resizing,
    onRootPointerDown,
    onMoveStart,
    onSurfacePress,
    onResizeStart,
  }
}
