<script setup lang="ts">
import type { IncrementalFields, TaskItem } from '../../../shared/types'
import { formatDate, isOverdue } from '../lib/dates'
import { isTouchContextMenu, startLongPress } from '../lib/longPress'

defineProps<{
  item: TaskItem
  fields: IncrementalFields
  dragging: boolean
  dropBefore: boolean
}>()
const emit = defineEmits<{
  (e: 'menu', event: PointerEvent): void
  (e: 'toggle'): void
  (e: 'handle-down', event: PointerEvent): void
}>()

/** Clic droit souris : menu immédiat. Appui long tactile : géré ci-dessous. */
function onRowContextMenu(e: MouseEvent): void {
  e.preventDefault()
  e.stopPropagation()
  if (isTouchContextMenu()) return
  emit('menu', e as PointerEvent)
}

/** Appui long tactile sur la ligne (hors poignée et cases) : menu de l'élément. */
function onRowPointerDown(e: PointerEvent): void {
  if (e.pointerType !== 'touch') return
  const target = e.target as HTMLElement | null
  if (target?.closest('input, button, .item-handle')) return
  startLongPress(e, {
    arm: () => {
      navigator.vibrate?.(10)
    },
    release: (ev, moved) => {
      if (ev && !moved) emit('menu', ev)
    },
  })
}
</script>

<template>
  <div v-if="dropBefore" class="drop-line" aria-hidden="true"></div>

  <div
    class="inc-item"
    :class="{ 'is-done': item.done, 'is-dragging': dragging }"
    :data-item-id="item.id"
    @pointerdown="onRowPointerDown"
    @contextmenu="onRowContextMenu"
  >
    <span
      class="item-handle"
      title="Glisser pour réordonner"
      aria-hidden="true"
      @pointerdown="emit('handle-down', $event)"
    >
      <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor">
        <circle cx="2.5" cy="2" r="1.25" />
        <circle cx="7.5" cy="2" r="1.25" />
        <circle cx="2.5" cy="7" r="1.25" />
        <circle cx="7.5" cy="7" r="1.25" />
        <circle cx="2.5" cy="12" r="1.25" />
        <circle cx="7.5" cy="12" r="1.25" />
      </svg>
    </span>

    <input
      class="item-check"
      type="checkbox"
      :checked="item.done"
      :aria-label="`Marquer « ${item.title} » comme fait`"
      @change="emit('toggle')"
      @pointerdown.stop
    />

    <div class="item-main">
      <div class="item-title">{{ item.title }}</div>
      <div v-if="fields.description && item.description" class="item-desc">
        {{ item.description }}
      </div>
      <span
        v-if="fields.dueDate && item.dueDate"
        class="item-due"
        :class="{ 'is-overdue': isOverdue(item.dueDate) && !item.done }"
      >
        {{ isOverdue(item.dueDate) && !item.done ? 'En retard · ' : ''
        }}{{ formatDate(item.dueDate) }}
      </span>
    </div>
  </div>
</template>
