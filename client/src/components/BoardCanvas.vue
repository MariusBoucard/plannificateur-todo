<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { BOARD_H, BOARD_W, clampZoom, viewport } from '../lib/viewport'
import { useBoardStore } from '../stores/board'

defineProps<{ loading?: boolean; loadError?: string | null }>()
const emit = defineEmits<{ (e: 'retry'): void }>()

const board = useBoardStore()
const viewportEl = ref<HTMLElement | null>(null)
const panning = ref(false)

const pointers = new Map<number, { x: number; y: number }>()

interface PanOrigin {
  cx: number
  cy: number
  tx: number
  ty: number
}
let panOrigin: PanOrigin | null = null

interface PinchOrigin {
  distance: number
  zoom: number
  /** Point du tableau (repère board) sous le milieu initial des deux doigts. */
  boardX: number
  boardY: number
}
let pinchOrigin: PinchOrigin | null = null

const sceneStyle = computed(() => ({
  width: `${BOARD_W}px`,
  height: `${BOARD_H}px`,
  transform: `translate(${viewport.tx}px, ${viewport.ty}px) scale(${viewport.zoom})`,
}))

const zoomPercent = computed(() => Math.round(viewport.zoom * 100))

function startPanFrom(x: number, y: number): void {
  panOrigin = { cx: x, cy: y, tx: viewport.tx, ty: viewport.ty }
}

function startPinch(): void {
  const [a, b] = [...pointers.values()]
  if (!a || !b) return
  const distance = Math.hypot(a.x - b.x, a.y - b.y)
  if (distance < 10) {
    pinchOrigin = null
    return
  }
  const el = viewportEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const px = (a.x + b.x) / 2 - rect.left
  const py = (a.y + b.y) / 2 - rect.top
  pinchOrigin = {
    distance,
    zoom: viewport.zoom,
    boardX: (px - viewport.tx) / viewport.zoom,
    boardY: (py - viewport.ty) / viewport.zoom,
  }
  panOrigin = null
}

function updatePinch(): void {
  const origin = pinchOrigin
  const el = viewportEl.value
  if (!origin || !el) return
  const [a, b] = [...pointers.values()]
  if (!a || !b) return
  const distance = Math.hypot(a.x - b.x, a.y - b.y)
  if (distance < 10) return
  const rect = el.getBoundingClientRect()
  const px = (a.x + b.x) / 2 - rect.left
  const py = (a.y + b.y) / 2 - rect.top
  const zoom = clampZoom(origin.zoom * (distance / origin.distance))
  // Le point du tableau sous le milieu des doigts suit ce milieu (zoom + déplacement).
  viewport.zoom = zoom
  viewport.tx = px - origin.boardX * zoom
  viewport.ty = py - origin.boardY * zoom
}

function updatePan(x: number, y: number): void {
  if (!panOrigin) return
  viewport.tx = Math.round(panOrigin.tx + (x - panOrigin.cx))
  viewport.ty = Math.round(panOrigin.ty + (y - panOrigin.cy))
}

function onWindowPointerMove(e: PointerEvent): void {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size >= 2) {
    updatePinch()
  } else if (pointers.size === 1) {
    updatePan(e.clientX, e.clientY)
  }
}

function endPointer(e: PointerEvent): void {
  if (!pointers.delete(e.pointerId)) return
  if (pointers.size >= 2) {
    startPinch()
    return
  }
  pinchOrigin = null
  if (pointers.size === 1) {
    // Il reste un doigt : on reprend le déplacement du fond sans saut.
    const [rest] = [...pointers.values()]
    if (rest) startPanFrom(rest.x, rest.y)
    return
  }
  panOrigin = null
  panning.value = false
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', endPointer)
  window.removeEventListener('pointercancel', endPointer)
}

function onViewportPointerDown(e: PointerEvent): void {
  if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return
  const target = e.target as HTMLElement | null
  if (target?.closest('.widget-wrap') || target?.closest('[data-no-pan]')) return
  e.preventDefault()
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size === 1) {
    startPanFrom(e.clientX, e.clientY)
  } else if (pointers.size === 2) {
    startPinch()
  }
  panning.value = true
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', endPointer)
  window.addEventListener('pointercancel', endPointer)
}

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', endPointer)
  window.removeEventListener('pointercancel', endPointer)
})

/** Zoome en gardant fixe le point (px, py) exprimé dans le repère du viewport. */
function zoomAt(newZoom: number, px: number, py: number): void {
  const oldZoom = viewport.zoom
  if (newZoom === oldZoom) return
  viewport.tx = px - ((px - viewport.tx) * newZoom) / oldZoom
  viewport.ty = py - ((py - viewport.ty) * newZoom) / oldZoom
  viewport.zoom = newZoom
}

function onWheel(e: WheelEvent): void {
  if (!e.ctrlKey) return
  const el = viewportEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const px = e.clientX - rect.left
  const py = e.clientY - rect.top
  const factor = Math.exp(-e.deltaY * 0.0015)
  zoomAt(clampZoom(viewport.zoom * factor), px, py)
}

function zoomStep(factor: number): void {
  const el = viewportEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  zoomAt(clampZoom(viewport.zoom * factor), rect.width / 2, rect.height / 2)
}

function clientToBoard(clientX: number, clientY: number): { x: number; y: number } {
  const el = viewportEl.value
  if (!el) return { x: 0, y: 0 }
  const rect = el.getBoundingClientRect()
  return {
    x: (clientX - rect.left - viewport.tx) / viewport.zoom,
    y: (clientY - rect.top - viewport.ty) / viewport.zoom,
  }
}

function containsPoint(clientX: number, clientY: number): boolean {
  const el = viewportEl.value
  if (!el) return false
  const rect = el.getBoundingClientRect()
  return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
}

function viewCenterBoard(): { x: number; y: number } {
  const el = viewportEl.value
  if (!el) return { x: BOARD_W / 2, y: BOARD_H / 2 }
  const rect = el.getBoundingClientRect()
  return clientToBoard(rect.left + rect.width / 2, rect.top + rect.height / 2)
}

function fit(): void {
  const el = viewportEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const visible = board.visible
  if (visible.length === 0) {
    viewport.zoom = 0.85
    viewport.tx = 24
    viewport.ty = 24
    return
  }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const w of visible) {
    minX = Math.min(minX, w.layout.x)
    minY = Math.min(minY, w.layout.y)
    maxX = Math.max(maxX, w.layout.x + w.layout.width)
    maxY = Math.max(maxY, w.layout.y + w.layout.height)
  }
  const pad = 70
  const zoom = clampZoom(
    Math.min(rect.width / (maxX - minX + pad * 2), rect.height / (maxY - minY + pad * 2)),
  )
  viewport.zoom = zoom
  viewport.tx = rect.width / 2 - ((minX + maxX) / 2) * zoom
  viewport.ty = rect.height / 2 - ((minY + maxY) / 2) * zoom
}

defineExpose({ clientToBoard, containsPoint, viewCenterBoard, fit })
</script>

<template>
  <div
    ref="viewportEl"
    class="canvas-viewport cork-surface"
    :class="{ 'is-panning': panning }"
    @pointerdown="onViewportPointerDown"
    @wheel.prevent="onWheel"
    @contextmenu.prevent
  >
    <div class="scene" :style="sceneStyle">
      <slot />
    </div>

    <div class="canvas-hint" data-no-pan>
      <span class="hint-desktop">Glisser le fond pour déplacer</span>
      <span class="hint-desktop" aria-hidden="true">·</span>
      <span class="hint-desktop">Ctrl + molette pour zoomer</span>
      <span class="hint-mobile">Glisser le fond · pincer pour zoomer</span>
      <span class="hint-desktop" aria-hidden="true">·</span>
      <span class="hint-desktop">{{ zoomPercent }} %</span>
    </div>

    <div class="canvas-zoombar" data-no-pan aria-label="Zoom">
      <button
        type="button"
        class="zoom-btn"
        aria-label="Zoom arrière"
        :disabled="viewport.zoom <= 0.25"
        @click="zoomStep(1 / 1.25)"
      >
        −
      </button>
      <span class="zoom-value">{{ zoomPercent }} %</span>
      <button
        type="button"
        class="zoom-btn"
        aria-label="Zoom avant"
        :disabled="viewport.zoom >= 2"
        @click="zoomStep(1.25)"
      >
        +
      </button>
    </div>

    <div v-if="loading" class="canvas-loading">
      <span class="spinner" aria-hidden="true"></span>
      <span>Chargement du tableau…</span>
    </div>

    <div v-else-if="loadError" class="canvas-loading">
      <span>Impossible de charger le tableau : {{ loadError }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="emit('retry')">
        Réessayer
      </button>
    </div>
  </div>
</template>
