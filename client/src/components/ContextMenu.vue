<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

interface MenuItem {
  label: string
  action: string
  danger?: boolean
}

const props = defineProps<{ x: number; y: number; items: MenuItem[] }>()
const emit = defineEmits<{
  (e: 'select', action: string): void
  (e: 'close'): void
}>()

const el = ref<HTMLElement | null>(null)
const pos = ref({ x: props.x, y: props.y })

function close(): void {
  emit('close')
}

function onOutside(e: Event): void {
  if (el.value && e.target instanceof Node && el.value.contains(e.target)) return
  close()
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') close()
}

function onScroll(e: Event): void {
  if (el.value && e.target instanceof Node && el.value.contains(e.target)) return
  close()
}

function pick(action: string): void {
  emit('select', action)
}

onMounted(async () => {
  await nextTick()
  const rect = el.value?.getBoundingClientRect()
  if (rect) {
    pos.value = {
      x: Math.max(8, Math.min(props.x, window.innerWidth - rect.width - 8)),
      y: Math.max(8, Math.min(props.y, window.innerHeight - rect.height - 8)),
    }
  }
  window.addEventListener('pointerdown', onOutside, true)
  window.addEventListener('contextmenu', onOutside, true)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', close)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onOutside, true)
  window.removeEventListener('contextmenu', onOutside, true)
  window.removeEventListener('keydown', onKey, true)
  window.removeEventListener('scroll', onScroll, true)
  window.removeEventListener('resize', close)
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="el"
      class="context-menu"
      role="menu"
      :style="{ left: pos.x + 'px', top: pos.y + 'px' }"
      @contextmenu.prevent
    >
      <button
        v-for="item in items"
        :key="item.action"
        type="button"
        role="menuitem"
        class="context-menu-item"
        :class="{ 'is-danger': item.danger }"
        @click="pick(item.action)"
      >
        {{ item.label }}
      </button>
    </div>
  </Teleport>
</template>
