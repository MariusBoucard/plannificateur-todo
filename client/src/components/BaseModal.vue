<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(
  defineProps<{ title: string; busy?: boolean; width?: string }>(),
  { busy: false, width: '480px' },
)
const emit = defineEmits<{ (e: 'close'): void }>()

const card = ref<HTMLElement | null>(null)

function requestClose(): void {
  if (!props.busy) emit('close')
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.stopPropagation()
    requestClose()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  requestAnimationFrame(() => card.value?.focus())
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="modal" appear>
      <div class="modal-overlay" @pointerdown.self="requestClose">
        <div
          ref="card"
          class="modal-card"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
          :style="{ maxWidth: width }"
        >
          <header class="mb-4 flex items-start justify-between gap-4">
            <h2 class="modal-title">{{ title }}</h2>
            <button
              type="button"
              class="-mt-1 -mr-1 icon-btn"
              aria-label="Fermer"
              :disabled="busy"
              @click="requestClose"
            >
              ✕
            </button>
          </header>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
