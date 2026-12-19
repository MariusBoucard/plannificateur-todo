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

/**
 * Un appui long tactile déclenche le menu au pointerup ; le navigateur émet
 * ensuite un clic « fantôme » au même endroit. On l'ignore un court instant
 * pour qu'il ne referme pas le menu (fond) ou ne sélectionne pas un élément.
 */
let ghostClickUntil = 0
let pointerDownAfterMount = false

function onGuardPointerDown(): void {
  pointerDownAfterMount = true
}

function onGhostClick(e: MouseEvent): void {
  // Un vrai clic (souris ou doigt) est toujours précédé d'un pointerdown après
  // le montage ; seul le clic fantôme du geste d'appui long n'en a pas.
  if (!pointerDownAfterMount && performance.now() < ghostClickUntil) {
    e.preventDefault()
    e.stopPropagation()
  }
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
  ghostClickUntil = performance.now() + 380
  window.addEventListener('pointerdown', onGuardPointerDown, true)
  window.addEventListener('click', onGhostClick, true)
  await nextTick()
  const rect = el.value?.getBoundingClientRect()
  if (rect) {
    pos.value = {
      x: Math.max(8, Math.min(props.x, window.innerWidth - rect.width - 8)),
      y: Math.max(8, Math.min(props.y, window.innerHeight - rect.height - 8)),
    }
  }
  window.addEventListener('contextmenu', onOutside, true)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', close)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onGuardPointerDown, true)
  window.removeEventListener('click', onGhostClick, true)
  window.removeEventListener('contextmenu', onOutside, true)
  window.removeEventListener('keydown', onKey, true)
  window.removeEventListener('scroll', onScroll, true)
  window.removeEventListener('resize', close)
})
</script>

<template>
  <Teleport to="body">
    <div class="context-backdrop" aria-hidden="true" @click.stop="close" @contextmenu.prevent.stop></div>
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
