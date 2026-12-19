<script setup lang="ts">
import type { Widget } from '../../../shared/types'
import { useBoardStore } from '../stores/board'
import { useToastsStore } from '../stores/toasts'
import { formatDate, isOverdue } from '../lib/dates'
import { errorMessage, fire } from '../lib/ui'

const board = useBoardStore()
const toasts = useToastsStore()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'edit', id: string): void
  (e: 'delete', widget: Widget): void
}>()

function restore(id: string): void {
  fire(
    board.updateWidget(id, { visible: true }).then(() => {
      toasts.success('Widget restauré sur le tableau.')
    }),
  )
}
</script>

<template>
  <aside class="hidden-panel" aria-label="Widgets masqués">
    <div class="panel-head">
      <h2 class="panel-title">Masqués</h2>
      <button type="button" class="icon-btn" aria-label="Fermer le panneau" @click="emit('close')">
        ✕
      </button>
    </div>

    <div class="panel-list">
      <p v-if="board.hidden.length === 0" class="panel-empty">
        Aucun widget masqué.<br />
        Clic droit ou appui long sur un widget puis « Masquer » pour le ranger ici.
      </p>

      <article
        v-for="w in board.hidden"
        :key="w.id"
        class="hidden-card"
        tabindex="0"
        role="button"
        :aria-label="`Modifier ${w.title}`"
        @click="emit('edit', w.id)"
        @keydown.enter.prevent="emit('edit', w.id)"
      >
        <h3 class="hidden-card-title">{{ w.title }}</h3>
        <p v-if="w.description" class="hidden-card-desc">{{ w.description }}</p>
        <div class="hidden-card-meta">
          <span class="hidden-card-type">
            <svg
              v-if="w.type === 'note'"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M5 4h11l3 3v13H5z" />
              <path d="M16 4v3h3" />
              <path d="M8.5 11h7M8.5 14.5h5" />
            </svg>
            <svg
              v-else
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4 6.5l1.6 1.6L8 5.6M4 12l1.6 1.6L8 11.1M4 17.5l1.6 1.6L8 16.6" />
              <path d="M11 6.5h9M11 12h9M11 17.5h9" />
            </svg>
            <span>{{ w.type === 'note' ? 'Post-it' : 'Liste incrémentale' }}</span>
          </span>
          <span
            v-if="w.dueDate"
            class="due-chip"
            :class="{ 'due-chip--overdue': isOverdue(w.dueDate) }"
          >
            {{ formatDate(w.dueDate) }}
          </span>
        </div>
        <div class="mt-2 flex gap-2" @click.stop>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            @click="restore(w.id)"
          >
            Restaurer
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm text-accent"
            @click="emit('delete', w)"
          >
            Supprimer
          </button>
        </div>
      </article>
    </div>
  </aside>
</template>
