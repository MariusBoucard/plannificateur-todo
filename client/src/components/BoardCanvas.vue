<script setup lang="ts">
import { computed, ref } from 'vue'
import { BOARD_H, BOARD_W, clampZoom, viewport } from '../lib/viewport'
import { useBoardStore } from '../stores/board'

defineProps<{ loading?: boolean; loadError?: string | null }>()
const emit = defineEmits<{ (e: 'retry'): void }>()

const board = useBoardStore()
const viewportEl = ref<HTMLElement | null>(null)
const panning = ref(false)

let panStart: { cx: number; cy: number; tx: number; ty: number } | null = null

const sceneStyle = computed(() => ({
  width: `${BOARD_W}px`,
  height: `${BOARD_H}px`,
  transform: `translate(${viewport.tx}px, ${viewport.ty}px) scale(${viewport.zoom})`,
}))

const zoomPercent = computed(() => Math.round(viewport.zoom * 100))

function onPanMove(e: PointerEvent): void {
  if (!panStart) return
  viewport.tx = Math.round(panStart.tx + (e.clientX - panStart.cx))
  viewport.ty = Math.round(panStart.ty + (e.clientY - panStart.cy))
}

function onPanEnd(): void {
  panning.value = false
  panStart = null
  window.removeEventListener('pointermove', onPanMove)
  window.removeEventListener('pointerup', onPanEnd)
  window.removeEventListener('pointercancel', onPanEnd)
}

function onViewportPointerDown(e: PointerEvent): void {
  if (e.button !== 0 && e.button !== 1) return
  const target = e.target as HTMLElement | null
  if (target?.closest('.widget-wrap') || target?.closest('[data-no-pan]')) return
  e.preventDefault()
  panning.value = true
  panStart = { cx: e.clientX, cy: e.clientY, tx: viewport.tx, ty: viewport.ty }
  window.addEventListener('pointermove', onPanMove)
  window.addEventListener('pointerup', onPanEnd)
  window.addEventListener('pointercancel', onPanEnd)
}

function onWheel(e: WheelEvent): void {
  if (!e.ctrlKey) return
  const el = viewportEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const px = e.clientX - rect.left
  const py = e.clientY - rect.top
  const oldZoom = viewport.zoom
  const factor = Math.exp(-e.deltaY * 0.0015)
  const newZoom = clampZoom(oldZoom * factor)
  if (newZoom === oldZoom) return
  // Le point sous le curseur reste fixe pendant le zoom.
  viewport.tx = px - ((px - viewport.tx) * newZoom) / oldZoom
  viewport.ty = py - ((py - viewport.ty) * newZoom) / oldZoom
  viewport.zoom = newZoom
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
      <span>Glisser le fond pour déplacer</span>
      <span aria-hidden="true">·</span>
      <span>Ctrl + molette pour zoomer</span>
      <span aria-hidden="true">·</span>
      <span>{{ zoomPercent }} %</span>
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
