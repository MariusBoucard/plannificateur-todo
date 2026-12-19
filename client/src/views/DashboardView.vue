<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Widget, WidgetType } from '../../../shared/types'
import BoardCanvas from '../components/BoardCanvas.vue'
import CpHeader from '../components/CpHeader.vue'
import CatalogSidebar from '../components/CatalogSidebar.vue'
import HiddenPanel from '../components/HiddenPanel.vue'
import NoteWidget from '../components/NoteWidget.vue'
import IncrementalWidget from '../components/IncrementalWidget.vue'
import ContextMenu from '../components/ContextMenu.vue'
import WidgetFormModal from '../components/WidgetFormModal.vue'
import TaskItemFormModal from '../components/TaskItemFormModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import { useBoardStore } from '../stores/board'
import { useToastsStore } from '../stores/toasts'
import { ApiError } from '../api/client'
import { fire } from '../lib/ui'
import { BOARD_H, BOARD_W } from '../lib/viewport'

const board = useBoardStore()
const toasts = useToastsStore()

const canvasRef = ref<InstanceType<typeof BoardCanvas> | null>(null)
const hiddenOpen = ref(false)
const catalogOpen = ref(false)

function toggleCatalog(): void {
  hiddenOpen.value = false
  catalogOpen.value = !catalogOpen.value
}

function toggleHidden(): void {
  catalogOpen.value = false
  hiddenOpen.value = !hiddenOpen.value
}

onMounted(async () => {
  if (board.loaded) return
  try {
    await board.load()
  } catch (err) {
    // loadError est affiché dans le canvas ; 401 est géré globalement
    if (!(err instanceof ApiError && err.status === 401)) {
      // rien de plus à faire ici
    }
  }
})

async function retryLoad(): Promise<void> {
  try {
    await board.load()
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return
    toasts.error(err instanceof Error ? err.message : 'Chargement impossible.')
  }
}

function fitAll(): void {
  canvasRef.value?.fit()
}

/* ---------- Menu contextuel ---------- */
type MenuState =
  | { kind: 'widget'; x: number; y: number; widgetId: string }
  | { kind: 'item'; x: number; y: number; widgetId: string; itemId: string }

const menu = ref<MenuState | null>(null)

function onWidgetMenu(widgetId: string, event: PointerEvent): void {
  menu.value = { kind: 'widget', x: event.clientX, y: event.clientY, widgetId }
}

function onItemMenu(widgetId: string, payload: { itemId: string; event: PointerEvent }): void {
  menu.value = {
    kind: 'item',
    x: payload.event.clientX,
    y: payload.event.clientY,
    widgetId,
    itemId: payload.itemId,
  }
}

const menuItems = computed(() => {
  if (!menu.value) return []
  if (menu.value.kind === 'widget') {
    return [
      { label: 'Modifier', action: 'edit' },
      { label: 'Masquer', action: 'hide' },
      { label: 'Supprimer', action: 'delete', danger: true },
    ]
  }
  return [
    { label: 'Modifier', action: 'edit' },
    { label: 'Supprimer', action: 'delete', danger: true },
  ]
})

function onMenuSelect(action: string): void {
  const current = menu.value
  menu.value = null
  if (!current) return

  if (current.kind === 'widget') {
    if (action === 'edit') openEditWidget(current.widgetId)
    else if (action === 'hide') hideWidget(current.widgetId)
    else if (action === 'delete') askDeleteWidget(current.widgetId)
    return
  }

  if (action === 'edit') {
    itemModal.value = { widgetId: current.widgetId, itemId: current.itemId }
  } else if (action === 'delete') {
    askDeleteItem(current.widgetId, current.itemId)
  }
}

function hideWidget(id: string): void {
  fire(board.updateWidget(id, { visible: false }))
}

/* ---------- Modales ---------- */
const widgetModal = ref<{
  mode: 'create' | 'edit'
  type?: WidgetType
  x?: number
  y?: number
  widgetId?: string
} | null>(null)

const itemModal = ref<{ widgetId: string; itemId: string } | null>(null)

type ConfirmState =
  | { kind: 'widget'; widgetId: string; title: string }
  | { kind: 'item'; widgetId: string; itemId: string; title: string }

const confirmState = ref<ConfirmState | null>(null)
const confirmBusy = ref(false)

function openEditWidget(id: string): void {
  if (!board.find(id)) return
  widgetModal.value = { mode: 'edit', widgetId: id }
}

function askDeleteWidget(id: string): void {
  const widget = board.find(id)
  if (!widget) return
  confirmState.value = { kind: 'widget', widgetId: id, title: widget.title }
}

function askDeleteItem(widgetId: string, itemId: string): void {
  const item = board.findIncremental(widgetId)?.items.find((i) => i.id === itemId)
  confirmState.value = { kind: 'item', widgetId, itemId, title: item?.title ?? '' }
}

const confirmTitle = computed(() =>
  confirmState.value ? `Supprimer définitivement « ${confirmState.value.title} » ?` : '',
)

const confirmMessage = computed(() => {
  const state = confirmState.value
  if (!state) return ''
  if (state.kind === 'widget') {
    return 'Ce widget et tout son contenu (éléments, image) seront supprimés définitivement. Cette action est irréversible.'
  }
  return 'Cet élément sera supprimé définitivement. Cette action est irréversible.'
})

async function confirmDelete(): Promise<void> {
  const state = confirmState.value
  if (!state || confirmBusy.value) return
  confirmBusy.value = true
  try {
    if (state.kind === 'widget') {
      await board.deleteWidget(state.widgetId)
    } else {
      await board.deleteItem(state.widgetId, state.itemId)
    }
    confirmState.value = null
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 401)) {
      toasts.error(err instanceof Error ? err.message : 'Suppression impossible.')
    }
  } finally {
    confirmBusy.value = false
  }
}

/* ---------- Drag depuis le catalogue ---------- */
interface CatalogDrag {
  type: WidgetType
  x: number
  y: number
  overCanvas: boolean
  moved: boolean
  startX: number
  startY: number
}

const catalogDrag = ref<CatalogDrag | null>(null)

function createAtCenter(type: WidgetType, center: { x: number; y: number }): void {
  const width = type === 'note' ? 300 : 360
  const height = type === 'note' ? 260 : 420
  widgetModal.value = {
    mode: 'create',
    type,
    x: Math.round(center.x - width / 2),
    y: Math.round(center.y - height / 2),
  }
}

function onCatalogMove(e: PointerEvent): void {
  const drag = catalogDrag.value
  if (!drag) return
  drag.x = e.clientX
  drag.y = e.clientY
  if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5) drag.moved = true
  drag.overCanvas = canvasRef.value?.containsPoint(e.clientX, e.clientY) ?? false
}

function cleanupCatalogListeners(): void {
  window.removeEventListener('pointermove', onCatalogMove)
  window.removeEventListener('pointerup', onCatalogUp)
  window.removeEventListener('pointercancel', cancelCatalogDrag)
}

function cancelCatalogDrag(): void {
  cleanupCatalogListeners()
  catalogDrag.value = null
}

function onCatalogUp(e: PointerEvent): void {
  const drag = catalogDrag.value
  cleanupCatalogListeners()
  catalogDrag.value = null
  if (!drag) return

  if (!drag.moved) {
    // Clic simple : création au centre de la vue courante.
    const center = canvasRef.value?.viewCenterBoard() ?? { x: BOARD_W / 2, y: BOARD_H / 2 }
    createAtCenter(drag.type, center)
    return
  }

  if (drag.overCanvas && canvasRef.value?.containsPoint(e.clientX, e.clientY)) {
    const point = canvasRef.value.clientToBoard(e.clientX, e.clientY)
    const width = drag.type === 'note' ? 300 : 360
    widgetModal.value = {
      mode: 'create',
      type: drag.type,
      x: Math.round(point.x - width / 2),
      y: Math.round(point.y - 26),
    }
  }
}

/** Tactile : toucher une tuile du catalogue crée le widget au centre de la vue. */
function onCatalogPick(type: WidgetType): void {
  catalogOpen.value = false
  const center = canvasRef.value?.viewCenterBoard() ?? { x: BOARD_W / 2, y: BOARD_H / 2 }
  createAtCenter(type, center)
}

function onCatalogDragStart(type: WidgetType, event: PointerEvent): void {
  catalogDrag.value = {
    type,
    x: event.clientX,
    y: event.clientY,
    overCanvas: false,
    moved: false,
    startX: event.clientX,
    startY: event.clientY,
  }
  window.addEventListener('pointermove', onCatalogMove)
  window.addEventListener('pointerup', onCatalogUp)
  window.addEventListener('pointercancel', cancelCatalogDrag)
}

onBeforeUnmount(cleanupCatalogListeners)

function onHiddenDelete(widget: Widget): void {
  askDeleteWidget(widget.id)
}
</script>

<template>
  <div class="dashboard-shell flex h-dvh w-full flex-col overflow-hidden">
    <CpHeader
      :hidden-count="board.hidden.length"
      :catalog-open="catalogOpen"
      :hidden-open="hiddenOpen"
      @fit="fitAll"
      @toggle-hidden="toggleHidden"
      @toggle-catalog="toggleCatalog"
    />

    <div class="relative flex min-h-0 flex-1">
      <CatalogSidebar
        :class="{ 'is-open': catalogOpen }"
        @drag-start="onCatalogDragStart"
        @pick="onCatalogPick"
        @close="catalogOpen = false"
      />
      <div
        v-if="catalogOpen"
        class="drawer-backdrop"
        aria-hidden="true"
        @pointerdown="catalogOpen = false"
      ></div>

      <main class="relative min-w-0 flex-1">
        <BoardCanvas
          ref="canvasRef"
          :loading="!board.loaded && !board.loadError"
          :load-error="board.loadError"
          @retry="retryLoad"
        >
          <template v-for="w in board.visible" :key="w.id">
            <NoteWidget
              v-if="w.type === 'note'"
              :widget="w"
              @menu="onWidgetMenu(w.id, $event)"
            />
            <IncrementalWidget
              v-else
              :widget="w"
              @menu="onWidgetMenu(w.id, $event)"
              @item-menu="onItemMenu(w.id, $event)"
            />
          </template>
        </BoardCanvas>

        <div
          v-if="hiddenOpen"
          class="drawer-backdrop drawer-backdrop--right"
          aria-hidden="true"
          @pointerdown="hiddenOpen = false"
        ></div>
        <Transition name="panel">
          <HiddenPanel
            v-if="hiddenOpen"
            @close="hiddenOpen = false"
            @edit="openEditWidget"
            @delete="onHiddenDelete"
          />
        </Transition>
      </main>
    </div>

    <div
      v-if="catalogDrag"
      class="catalog-ghost"
      :class="{ 'is-over': catalogDrag.overCanvas }"
      :style="{ left: catalogDrag.x + 'px', top: catalogDrag.y + 'px' }"
      aria-hidden="true"
    >
      <span class="catalog-tile-name">
        {{ catalogDrag.type === 'note' ? 'Post-it' : 'Liste incrémentale' }}
      </span>
    </div>

    <ContextMenu
      v-if="menu"
      :x="menu.x"
      :y="menu.y"
      :items="menuItems"
      @select="onMenuSelect"
      @close="menu = null"
    />

    <WidgetFormModal
      v-if="widgetModal"
      :mode="widgetModal.mode"
      :widget-type="widgetModal.type"
      :widget-id="widgetModal.widgetId"
      :x="widgetModal.x"
      :y="widgetModal.y"
      @close="widgetModal = null"
      @saved="widgetModal = null"
    />

    <TaskItemFormModal
      v-if="itemModal"
      :widget-id="itemModal.widgetId"
      :item-id="itemModal.itemId"
      @close="itemModal = null"
      @saved="itemModal = null"
    />

    <ConfirmModal
      v-if="confirmState"
      :title="confirmTitle"
      :message="confirmMessage"
      :busy="confirmBusy"
      confirm-label="Supprimer"
      @cancel="confirmState = null"
      @confirm="confirmDelete"
    />
  </div>
</template>
