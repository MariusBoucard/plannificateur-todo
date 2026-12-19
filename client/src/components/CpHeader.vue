<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useBoardStore } from '../stores/board'
import { useToastsStore } from '../stores/toasts'

defineProps<{ hiddenCount: number; catalogOpen?: boolean; hiddenOpen?: boolean }>()
const emit = defineEmits<{
  (e: 'fit'): void
  (e: 'toggle-hidden'): void
  (e: 'toggle-catalog'): void
}>()

const router = useRouter()
const auth = useAuthStore()
const board = useBoardStore()
const toasts = useToastsStore()

async function logout(): Promise<void> {
  await auth.logout()
  board.reset()
  toasts.info('Déconnecté.')
  void router.push('/login')
}
</script>

<template>
  <header class="app-header">
    <div class="flex min-w-0 items-center gap-2">
      <button
        type="button"
        class="header-icon-btn header-only-mobile"
        title="Catalogue"
        aria-label="Ouvrir le catalogue"
        :aria-expanded="Boolean(catalogOpen)"
        @click="emit('toggle-catalog')"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <h1 class="app-title font-hand leading-none font-bold tracking-wide text-[#f7ead2]">
        Dashboard
      </h1>
    </div>

    <!-- Desktop : boutons libellés -->
    <div class="header-desktop items-center gap-2">
      <button type="button" class="header-btn" @click="emit('fit')">Ajuster</button>
      <button type="button" class="header-btn" @click="emit('toggle-hidden')">
        Masqués
        <span v-if="hiddenCount > 0" class="header-badge">{{ hiddenCount }}</span>
      </button>
      <span class="mx-1 h-6 w-px bg-[rgba(247,234,210,0.2)]"></span>
      <span class="text-sm font-medium text-[rgba(247,234,210,0.85)]">{{ auth.user }}</span>
      <button type="button" class="header-btn" @click="logout">Déconnexion</button>
    </div>

    <!-- Mobile : boutons icônes compacts -->
    <div class="header-mobile items-center gap-1">
      <button
        type="button"
        class="header-icon-btn"
        title="Ajuster"
        aria-label="Ajuster la vue"
        @click="emit('fit')"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
        </svg>
      </button>
      <button
        type="button"
        class="header-icon-btn relative"
        :title="hiddenCount > 0 ? `Widgets masqués (${hiddenCount})` : 'Widgets masqués'"
        :aria-label="
          hiddenCount > 0 ? `Widgets masqués (${hiddenCount})` : 'Widgets masqués'
        "
        :aria-expanded="Boolean(hiddenOpen)"
        @click="emit('toggle-hidden')"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 8h16v12H4z" />
          <path d="M4 8l2-4h12l2 4M10 12h4" />
        </svg>
        <span v-if="hiddenCount > 0" class="header-badge header-badge--floating">
          {{ hiddenCount }}
        </span>
      </button>
      <button
        type="button"
        class="header-icon-btn"
        title="Déconnexion"
        aria-label="Déconnexion"
        @click="logout"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" />
        </svg>
      </button>
    </div>
  </header>
</template>
