<script setup lang="ts">
import { onMounted, ref } from 'vue'
import BaseModal from './BaseModal.vue'

withDefaults(
  defineProps<{
    title: string
    message: string
    confirmLabel?: string
    busy?: boolean
  }>(),
  { confirmLabel: 'Supprimer', busy: false },
)
const emit = defineEmits<{ (e: 'confirm'): void; (e: 'cancel'): void }>()

const cancelBtn = ref<HTMLButtonElement | null>(null)

// Focus initial sur « Annuler » (action sûre) plutôt que sur le bouton danger.
onMounted(() => {
  requestAnimationFrame(() => cancelBtn.value?.focus())
})
</script>

<template>
  <BaseModal :title="title" :busy="busy" width="420px" @close="emit('cancel')">
    <p class="text-sm leading-relaxed text-ink-soft">{{ message }}</p>
    <div class="modal-actions mt-5">
      <button
        ref="cancelBtn"
        type="button"
        class="btn btn-ghost"
        :disabled="busy"
        @click="emit('cancel')"
      >
        Annuler
      </button>
      <button type="button" class="btn btn-danger" :disabled="busy" @click="emit('confirm')">
        {{ confirmLabel }}
      </button>
    </div>
  </BaseModal>
</template>
