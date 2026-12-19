<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { IncrementalWidget, TaskItem } from '../../../shared/types'
import TaskItemRow from './TaskItemRow.vue'
import { useWidgetTransform } from '../lib/useWidgetTransform'
import { ApiError } from '../api/client'
import { useBoardStore } from '../stores/board'
import { useToastsStore } from '../stores/toasts'
import { formatDate, isOverdue } from '../lib/dates'
import { errorMessage, fire, tiltFor } from '../lib/ui'
import { isTouchContextMenu } from '../lib/longPress'

const props = defineProps<{ widget: IncrementalWidget }>()
const emit = defineEmits<{
  (e: 'menu', event: PointerEvent): void
  (e: 'item-menu', payload: { itemId: string; event: PointerEvent }): void
}>()

/** Clic droit souris : menu immédiat. Appui long tactile : géré par useWidgetTransform. */
function onWidgetContextMenu(e: MouseEvent): void {
  e.preventDefault()
  e.stopPropagation()
  if (isTouchContextMenu()) return
  emit('menu', e as PointerEvent)
}

const board = useBoardStore()
const toasts = useToastsStore()
const { layout, dragging, resizing, onRootPointerDown, onMoveStart, onResizeStart } =
  useWidgetTransform(() => props.widget, {
    onLongPressMenu: (event) => emit('menu', event),
  })

const tilt = tiltFor(props.widget.id)
const overdue = computed(() => isOverdue(props.widget.dueDate))

/* ---------- Ajout rapide d'élément ---------- */
const newTitle = ref('')
const metaOpen = ref(false)
const newDescription = ref('')
const newDueDate = ref('')
const adding = ref(false)
const showMetaToggle = computed(
  () => props.widget.fields.description || props.widget.fields.dueDate,
)

async function submitAdd(): Promise<void> {
  const title = newTitle.value.trim()
  if (!title || adding.value) return
  const payload: { title: string; description?: string; dueDate?: string | null } = { title }
  if (metaOpen.value) {
    if (props.widget.fields.description && newDescription.value.trim()) {
      payload.description = newDescription.value.trim()
    }
    if (props.widget.fields.dueDate && newDueDate.value) {
      payload.dueDate = newDueDate.value
    }
  }
  adding.value = true
  try {
    await board.addItem(props.widget.id, payload)
    newTitle.value = ''
    newDescription.value = ''
    newDueDate.value = ''
    metaOpen.value = false
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return
    toasts.error(errorMessage(err))
  } finally {
    adding.value = false
  }
}

function toggleItem(item: TaskItem): void {
  fire(board.updateItem(props.widget.id, item.id, { done: !item.done }))
}

function onItemMenu(item: TaskItem, event: PointerEvent): void {
  emit('item-menu', { itemId: item.id, event })
}

/* ---------- Réordonnancement des éléments ---------- */
const listEl = ref<HTMLElement | null>(null)
const dragItemId = ref<string | null>(null)
const dropBeforeId = ref<string | null>(null)
let rowCenters: Array<{ id: string; centerY: number }> = []

function computeDrop(clientY: number): void {
  const dragged = dragItemId.value
  if (!dragged) return
  const remaining = rowCenters.filter((row) => row.id !== dragged)
  const index = remaining.filter((row) => row.centerY < clientY).length
  dropBeforeId.value = remaining[index]?.id ?? '__end__'
}

function onItemMove(e: PointerEvent): void {
  computeDrop(e.clientY)
}

function onItemUp(): void {
  window.removeEventListener('pointermove', onItemMove)
  window.removeEventListener('pointerup', onItemUp)
  window.removeEventListener('pointercancel', onItemUp)

  const dragged = dragItemId.value
  const before = dropBeforeId.value
  dragItemId.value = null
  dropBeforeId.value = null
  if (!dragged || !before) return

  const ids = props.widget.items.map((item) => item.id)
  const remaining = ids.filter((id) => id !== dragged)
  const index = before === '__end__' ? remaining.length : remaining.indexOf(before)
  if (index === -1) return
  remaining.splice(index, 0, dragged)
  if (remaining.join('|') === ids.join('|')) return
  fire(board.reorderItems(props.widget.id, remaining))
}

function onItemHandleDown(e: PointerEvent, item: TaskItem): void {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  const rows = Array.from(
    listEl.value?.querySelectorAll<HTMLElement>('[data-item-id]') ?? [],
  )
  rowCenters = rows.map((el) => {
    const rect = el.getBoundingClientRect()
    return { id: el.dataset.itemId ?? '', centerY: rect.top + rect.height / 2 }
  })
  dragItemId.value = item.id
  computeDrop(e.clientY)
  window.addEventListener('pointermove', onItemMove)
  window.addEventListener('pointerup', onItemUp)
  window.addEventListener('pointercancel', onItemUp)
}

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onItemMove)
  window.removeEventListener('pointerup', onItemUp)
  window.removeEventListener('pointercancel', onItemUp)
})
</script>

<template>
  <div
    class="widget-wrap"
    :class="{ 'is-dragging': dragging, 'is-resizing': resizing }"
    :style="{
      left: layout.x + 'px',
      top: layout.y + 'px',
      width: layout.width + 'px',
      height: layout.height + 'px',
      zIndex: layout.z,
    }"
    @pointerdown.capture="onRootPointerDown"
    @contextmenu="onWidgetContextMenu"
  >
    <div class="paper widget-paper" :style="{ '--tilt': tilt + 'deg' }">
      <div class="pin" aria-hidden="true"></div>

      <header class="widget-head" title="Glisser pour déplacer" @pointerdown="onMoveStart">
        <h3 class="widget-title">{{ widget.title }}</h3>
        <p v-if="widget.description" class="widget-desc mt-1 max-h-[54px] overflow-y-auto">
          {{ widget.description }}
        </p>
        <span
          v-if="widget.dueDate"
          class="due-chip mt-2"
          :class="{ 'due-chip--overdue': overdue }"
        >
          {{ overdue ? 'En retard · ' : 'Échéance · ' }}{{ formatDate(widget.dueDate) }}
        </span>
      </header>

      <div v-if="widget.image" class="widget-image-wrap mx-[18px] mb-2 shrink-0">
        <img
          :src="`/uploads/${widget.image}`"
          class="widget-image max-h-[120px]"
          draggable="false"
          alt=""
        />
      </div>

      <div ref="listEl" class="inc-items">
        <TaskItemRow
          v-for="item in widget.items"
          :key="item.id"
          :item="item"
          :fields="widget.fields"
          :dragging="dragItemId === item.id"
          :drop-before="dropBeforeId === item.id"
          @menu="onItemMenu(item, $event)"
          @toggle="toggleItem(item)"
          @handle-down="onItemHandleDown($event, item)"
        />

        <div v-if="dropBeforeId === '__end__'" class="drop-line" aria-hidden="true"></div>

        <p v-if="widget.items.length === 0" class="px-2 py-2 text-[12.5px] text-[#8a7c6c]">
          Aucun élément pour l'instant.
        </p>
      </div>

      <div class="inc-add">
        <form class="inc-add-row" @submit.prevent="submitAdd">
          <input
            v-model="newTitle"
            class="inc-add-input"
            type="text"
            maxlength="120"
            placeholder="Ajouter un élément…"
            aria-label="Nouvel élément"
            autocomplete="off"
          />
          <button
            v-if="showMetaToggle"
            type="button"
            class="inc-add-toggle"
            :class="{ 'is-open': metaOpen }"
            :aria-expanded="metaOpen"
            aria-label="Métadonnées de l'élément à ajouter"
            title="Description / date du nouvel élément"
            @click="metaOpen = !metaOpen"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M2.5 4.5L6 8l3.5-3.5" />
            </svg>
          </button>
          <button
            type="submit"
            class="btn btn-primary btn-sm"
            :disabled="!newTitle.trim() || adding"
          >
            Ajouter
          </button>
        </form>

        <div v-if="metaOpen && showMetaToggle" class="inc-add-meta">
          <textarea
            v-if="widget.fields.description"
            v-model="newDescription"
            class="textarea"
            rows="2"
            maxlength="2000"
            placeholder="Description (optionnelle)"
            aria-label="Description du nouvel élément"
          ></textarea>
          <input
            v-if="widget.fields.dueDate"
            v-model="newDueDate"
            class="input"
            type="date"
            aria-label="Date du nouvel élément"
          />
        </div>
      </div>

      <footer class="widget-foot">
        <span>créé le {{ formatDate(widget.createdAt.slice(0, 10)) }}</span>
      </footer>
    </div>

    <div
      class="resize-handle"
      title="Redimensionner"
      aria-hidden="true"
      @pointerdown="onResizeStart"
    ></div>
  </div>
</template>
