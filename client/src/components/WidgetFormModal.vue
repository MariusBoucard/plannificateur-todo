<script setup lang="ts">
import { computed, ref } from 'vue'
import type { WidgetType } from '../../../shared/types'
import BaseModal from './BaseModal.vue'
import ImageField from './ImageField.vue'
import { ApiError } from '../api/client'
import type { CreateWidgetPayload, UpdateWidgetPatch } from '../api/endpoints'
import { useBoardStore } from '../stores/board'

const props = defineProps<{
  mode: 'create' | 'edit'
  widgetType?: WidgetType
  widgetId?: string
  x?: number
  y?: number
}>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>()

const board = useBoardStore()
const existing = computed(() =>
  props.mode === 'edit' && props.widgetId ? board.find(props.widgetId) : undefined,
)

const type: WidgetType =
  props.mode === 'create' ? (props.widgetType ?? 'note') : (existing.value?.type ?? 'note')
const isIncremental = type === 'incremental'
const existingFields =
  existing.value && existing.value.type === 'incremental' ? existing.value.fields : null

const title = ref(existing.value?.title ?? '')
const description = ref(existing.value?.description ?? '')
const dueDate = ref(existing.value?.dueDate ?? '')
const image = ref<string | null>(existing.value?.image ?? null)
const fieldDescription = ref(existingFields?.description ?? true)
const fieldDue = ref(existingFields?.dueDate ?? true)
const saving = ref(false)
const error = ref<string | null>(null)

const modalTitle = computed(() => {
  if (props.mode === 'edit') return 'Modifier le widget'
  return type === 'note' ? 'Nouveau post-it' : 'Nouvelle liste incrémentale'
})

async function submit(): Promise<void> {
  error.value = null
  const trimmedTitle = title.value.trim()
  if (!trimmedTitle) {
    error.value = 'Le titre est requis.'
    return
  }

  saving.value = true
  try {
    const common = {
      title: trimmedTitle,
      description: description.value,
      dueDate: dueDate.value || null,
      image: image.value,
    }

    if (props.mode === 'create') {
      const payload: CreateWidgetPayload = {
        type,
        ...common,
        layout: { x: props.x ?? 200, y: props.y ?? 160 },
      }
      if (isIncremental) {
        payload.fields = { description: fieldDescription.value, dueDate: fieldDue.value }
      }
      await board.createWidget(payload)
    } else if (props.widgetId) {
      const patch: UpdateWidgetPatch = { ...common }
      if (isIncremental) {
        patch.fields = { description: fieldDescription.value, dueDate: fieldDue.value }
      }
      await board.updateWidget(props.widgetId, patch)
    }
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
  <BaseModal :title="modalTitle" :busy="saving" width="520px" @close="emit('close')">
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
          placeholder="Ex. Apprendre la guitare"
        />
      </label>

      <label class="field">
        <span class="field-label">Description</span>
        <textarea
          v-model="description"
          class="textarea"
          maxlength="2000"
          rows="3"
          placeholder="Quelques mots pour vous en souvenir…"
        ></textarea>
      </label>

      <div class="grid gap-4 sm:grid-cols-2">
        <label class="field">
          <span class="field-label">Échéance</span>
          <input v-model="dueDate" class="input" type="date" />
        </label>
        <div class="text-xs leading-relaxed text-ink-soft self-end pb-1">
          {{
            isIncremental
              ? 'Date de fin de la liste (optionnelle).'
              : 'Date de fin souhaitée (optionnelle).'
          }}
        </div>
      </div>

      <ImageField v-model="image" />

      <template v-if="isIncremental">
        <div class="flex flex-col gap-2">
          <span class="field-label">Champs affichés sur les éléments</span>
          <label class="checkbox-row">
            <input v-model="fieldDescription" type="checkbox" />
            <span>
              <span class="checkbox-row-title block">Description des éléments</span>
              <span class="checkbox-row-hint block">Affiche la description sous chaque élément.</span>
            </span>
          </label>
          <label class="checkbox-row">
            <input v-model="fieldDue" type="checkbox" />
            <span>
              <span class="checkbox-row-title block">Date des éléments</span>
              <span class="checkbox-row-hint block">Affiche l'échéance de chaque élément.</span>
            </span>
          </label>
          <p v-if="mode === 'edit'" class="text-xs leading-relaxed text-ink-soft">
            Les valeurs existantes des éléments sont conservées : décocher masque le champ sans
            rien effacer, recocher le réaffiche.
          </p>
        </div>
      </template>

      <p v-if="error" class="form-error">{{ error }}</p>

      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" :disabled="saving" @click="emit('close')">
          Annuler
        </button>
        <button type="submit" class="btn btn-primary" :disabled="saving">
          {{ saving ? 'Enregistrement…' : mode === 'create' ? 'Créer' : 'Enregistrer' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>
