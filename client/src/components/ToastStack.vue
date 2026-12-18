<script setup lang="ts">
import { useToastsStore } from '../stores/toasts'

const toasts = useToastsStore()
</script>

<template>
  <TransitionGroup name="toast" tag="div" class="toast-stack">
    <button
      v-for="toast in toasts.items"
      :key="toast.id"
      type="button"
      class="toast"
      :class="`toast--${toast.kind}`"
      @click="toasts.dismiss(toast.id)"
    >
      {{ toast.message }}
    </button>
  </TransitionGroup>
</template>
