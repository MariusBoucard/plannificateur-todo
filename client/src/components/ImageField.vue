<script setup lang="ts">
import { ref } from 'vue'
import { API } from '../api/endpoints'
import { ApiError } from '../api/client'

defineProps<{ modelValue: string | null }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: string | null): void }>()

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_BYTES = 5 * 1024 * 1024

const input = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const error = ref<string | null>(null)

async function onChange(e: Event): Promise<void> {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return

  error.value = null
  if (!ALLOWED.includes(file.type)) {
    error.value = "Type d'image non supporté (JPEG, PNG, WebP ou GIF)."
    return
  }
  if (file.size > MAX_BYTES) {
    error.value = 'Image trop lourde (5 Mo max).'
    return
  }

  uploading.value = true
  try {
    const result = await API.uploadImage(file)
    emit('update:modelValue', result.filename)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return
    error.value = err instanceof Error ? err.message : "Échec de l'envoi."
  } finally {
    uploading.value = false
  }
}

function remove(): void {
  error.value = null
  emit('update:modelValue', null)
}
</script>

<template>
  <div class="field">
    <span class="field-label">Image</span>
    <div v-if="modelValue" class="widget-image-wrap">
      <img :src="`/uploads/${modelValue}`" class="widget-image max-h-40" alt="Aperçu de l'image" />
    </div>
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="uploading"
        @click="input?.click()"
      >
        {{ uploading ? 'Envoi…' : modelValue ? "Remplacer l'image" : 'Choisir une image' }}
      </button>
      <button
        v-if="modelValue"
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="uploading"
        @click="remove"
      >
        Retirer
      </button>
      <input
        ref="input"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        class="hidden"
        @change="onChange"
      />
    </div>
    <p v-if="error" class="form-error">{{ error }}</p>
  </div>
</template>
