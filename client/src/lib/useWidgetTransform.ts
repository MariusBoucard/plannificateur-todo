import { ref, watch } from 'vue'
import type { Layout, Widget } from '../../../shared/types'
import { BOARD_H, BOARD_W, viewport } from './viewport'
import { useBoardStore } from '../stores/board'
import { fire } from './ui'

const MIN_W: Record<Widget['type'], number> = { note: 240, incremental: 260 }
const MIN_H: Record<Widget['type'], number> = { note: 160, incremental: 240 }
const MAX_SIZE = 2000

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

export function useWidgetTransform(getWidget: () => Widget) {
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
  function onRootPointerDown(): void {
    const widget = getWidget()
    if (widget.layout.z >= board.maxZ) return
    board.bringToFront(widget.id)
  }

  function onMove(e: PointerEvent): void {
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

  function onUp(): void {
    if (!dragging.value) return
    dragging.value = false
    resizing.value = false
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)

    const next = { ...layout.value }
    const prev = dragStart.layout
    if (
      next.x !== prev.x ||
      next.y !== prev.y ||
      next.width !== prev.width ||
      next.height !== prev.height
    ) {
      fire(board.updateLayout(getWidget().id, next))
    }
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
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  function onMoveStart(e: PointerEvent): void {
    begin(e, 'move')
  }

  function onResizeStart(e: PointerEvent): void {
    begin(e, 'resize')
  }

  return { layout, dragging, resizing, onRootPointerDown, onMoveStart, onResizeStart }
}
