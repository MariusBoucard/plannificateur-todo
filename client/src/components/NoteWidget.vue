<script setup lang="ts">
import { computed } from 'vue'
import type { NoteWidget } from '../../../shared/types'
import { useWidgetTransform } from '../lib/useWidgetTransform'
import { formatDate, isOverdue } from '../lib/dates'
import { tiltFor } from '../lib/ui'
import { isTouchContextMenu } from '../lib/longPress'

const props = defineProps<{ widget: NoteWidget }>()
const emit = defineEmits<{ (e: 'menu', event: PointerEvent): void }>()

/** Clic droit souris : menu immédiat. Appui long tactile : géré par useWidgetTransform. */
function onWidgetContextMenu(e: MouseEvent): void {
  e.preventDefault()
  e.stopPropagation()
  if (isTouchContextMenu()) return
  emit('menu', e as PointerEvent)
}

const { layout, dragging, resizing, onRootPointerDown, onMoveStart, onSurfacePress, onResizeStart } =
  useWidgetTransform(() => props.widget, {
    onLongPressMenu: (event) => emit('menu', event),
  })

const tilt = tiltFor(props.widget.id)
const overdue = computed(() => isOverdue(props.widget.dueDate))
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
    <div
      class="paper paper-note widget-paper"
      :style="{ '--tilt': tilt + 'deg' }"
      @pointerdown="onSurfacePress"
    >
      <div class="pin" aria-hidden="true"></div>

      <header class="widget-head" title="Glisser pour déplacer" @pointerdown="onMoveStart">
        <h3 class="widget-title">{{ widget.title }}</h3>
      </header>

      <div class="widget-body">
        <p v-if="widget.description" class="widget-desc">{{ widget.description }}</p>
        <div v-if="widget.image" class="widget-image-wrap">
          <img :src="`/uploads/${widget.image}`" class="widget-image" draggable="false" alt="" />
        </div>
      </div>

      <footer class="widget-foot">
        <span v-if="widget.dueDate" class="due-chip" :class="{ 'due-chip--overdue': overdue }">
          {{ overdue ? 'En retard · ' : 'Échéance · ' }}{{ formatDate(widget.dueDate) }}
        </span>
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
