<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import ToastStack from './components/ToastStack.vue'
import { useAuthStore } from './stores/auth'
import { useBoardStore } from './stores/board'
import { useToastsStore } from './stores/toasts'

const router = useRouter()
const auth = useAuthStore()
const board = useBoardStore()
const toasts = useToastsStore()

function onExpired(): void {
  if (!auth.user) return
  auth.reset()
  board.reset()
  toasts.info('Session expirée. Reconnectez-vous.')
  void router.push('/login')
}

onMounted(() => window.addEventListener('auth:expired', onExpired))
onBeforeUnmount(() => window.removeEventListener('auth:expired', onExpired))
</script>

<template>
  <RouterView />
  <ToastStack />
</template>
