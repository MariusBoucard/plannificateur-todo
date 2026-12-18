<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useBoardStore } from '../stores/board'
import { useToastsStore } from '../stores/toasts'

defineProps<{ hiddenCount: number }>()
const emit = defineEmits<{ (e: 'fit'): void; (e: 'toggle-hidden'): void }>()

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
    <h1 class="font-hand text-[34px] leading-none font-bold tracking-wide text-[#f7ead2]">
      Dashboard
    </h1>
    <div class="flex items-center gap-2">
      <button type="button" class="header-btn" @click="emit('fit')">Ajuster</button>
      <button type="button" class="header-btn" @click="emit('toggle-hidden')">
        Masqués
        <span v-if="hiddenCount > 0" class="header-badge">{{ hiddenCount }}</span>
      </button>
      <span class="mx-1 h-6 w-px bg-[rgba(247,234,210,0.2)]"></span>
      <span class="text-sm font-medium text-[rgba(247,234,210,0.85)]">{{ auth.user }}</span>
      <button type="button" class="header-btn" @click="logout">Déconnexion</button>
    </div>
  </header>
</template>
