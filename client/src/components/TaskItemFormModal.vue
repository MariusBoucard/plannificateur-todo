<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { ApiError } from '../api/client'
import { useBoardStore } from '../stores/board'

const props = defineProps<{ widgetId: string; itemId: string }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>()

const board = useBoardStore()
const item = computed(() =>
  board.findIncremental(props.widgetId)?.items.find((i) => i.id === props.itemId),
)

const title = ref(item.value?.title ?? '')
const description = ref(item.value?.description ?? '')
const dueDate = ref(item.value?.dueDate ?? '')
const done = ref(item.value?.done ?? false)
const saving = ref(false)
const error = ref<string | null>(null)

async function submit(): Promise<void> {
  error.value = null
  if (!item.value) {
    emit('close')
    return
  }
  const trimmedTitle = title.value.trim()
  if (!trimmedTitle) {
    error.value = 'Le titre est requis.'
    return
  }
  saving.value = true
  try {
    await board.updateItem(props.widgetId, props.itemId, {
      title: trimmedTitle,
      description: description.value,
      dueDate: dueDate.value || null,
      done: done.value,
    })
    emit('saved')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return
    error.value = err instanceof Error ? err.message : 'Enregistrement impossible.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseModal title="Modifier l'élément" :busy="saving" width="460px" @close="emit('close')">
    <form class="flex flex-col gap-4" @submit.prevent="submit">
      <label class="field">
        <span class="field-label">Titre</span>
        <input
          v-model="title"
          class="input"
          type="text"
          maxlength="120"
          required
          autocomplete="off"
        />
      </label>

      <label class="field">
        <span class="field-label">Description</span>
        <textarea
          v-model="description"
          class="textarea"
          maxlength="2000"
          rows="3"
          placeholder="Détails, notes…"
        ></textarea>
      </label>

      <label class="field">
        <span class="field-label">Date</span>
        <input v-model="dueDate" class="input" type="date" />
      </label>

      <label class="checkbox-row">
        <input v-model="done" type="checkbox" />
        <span>
          <span class="checkbox-row-title block">Élément coché</span>
          <span class="checkbox-row-hint block">Marque l'élément comme fait.</span>
        </span>
      </label>

      <p v-if="error" class="form-error">{{ error }}</p>

      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" :disabled="saving" @click="emit('close')">
          Annuler
        </button>
        <button type="submit" class="btn btn-primary" :disabled="saving">
          {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>
