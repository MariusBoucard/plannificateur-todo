<script setup lang="ts">
import type { WidgetType } from '../../../shared/types'

const emit = defineEmits<{
  (e: 'drag-start', type: WidgetType, event: PointerEvent): void
  (e: 'pick', type: WidgetType): void
  (e: 'close'): void
}>()

function onDown(type: WidgetType, e: PointerEvent): void {
  if (e.button !== 0) return
  e.preventDefault()
  if (e.pointerType === 'touch') {
    // Tactile : un toucher crée directement le widget au centre de la vue.
    emit('pick', type)
    return
  }
  emit('drag-start', type, e)
}
</script>

<template>
  <aside class="catalog" aria-label="Catalogue de widgets">
    <div class="catalog-head">
      <div>
        <h2 class="catalog-title">Catalogue</h2>
        <p class="catalog-sub">Glissez un widget sur le tableau, ou touchez-le</p>
      </div>
      <button
        type="button"
        class="icon-btn catalog-close"
        aria-label="Fermer le catalogue"
        @click="emit('close')"
      >
        ✕
      </button>
    </div>

    <div class="catalog-tiles">
      <button
        type="button"
        class="catalog-tile"
        title="Glisser sur le tableau (ou cliquer pour créer au centre)"
        @pointerdown="onDown('note', $event)"
        @contextmenu.prevent
      >
        <span class="catalog-ico" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M5 4h11l3 3v13H5z" />
            <path d="M16 4v3h3" />
            <path d="M8.5 11h7M8.5 14.5h5" />
          </svg>
        </span>
        <span>
          <span class="catalog-tile-name block">Post-it</span>
          <span class="catalog-tile-cap block">Tâche de long terme</span>
        </span>
      </button>

      <button
        type="button"
        class="catalog-tile catalog-tile--list"
        title="Glisser sur le tableau (ou cliquer pour créer au centre)"
        @pointerdown="onDown('incremental', $event)"
        @contextmenu.prevent
      >
        <span class="catalog-ico" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M4 6.5l1.6 1.6L8 5.6M4 12l1.6 1.6L8 11.1M4 17.5l1.6 1.6L8 16.6" />
            <path d="M11 6.5h9M11 12h9M11 17.5h9" />
          </svg>
        </span>
        <span>
          <span class="catalog-tile-name block">Liste incrémentale</span>
          <span class="catalog-tile-cap block">Discipline à découvrir</span>
        </span>
      </button>
    </div>

    <p class="catalog-foot">
      Un clic crée le widget au centre de la vue. Un appui long sur un widget (ou clic droit)
      permet de le modifier, de le masquer ou de le supprimer.
    </p>
  </aside>
</template>
