import { defineStore } from 'pinia'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  kind: ToastKind
  message: string
}

let seq = 0

export const useToastsStore = defineStore('toasts', {
  state: () => ({ items: [] as Toast[] }),
  actions: {
    push(kind: ToastKind, message: string) {
      const id = ++seq
      this.items.push({ id, kind, message })
      window.setTimeout(() => this.dismiss(id), kind === 'error' ? 5500 : 3500)
    },
    success(message: string) {
      this.push('success', message)
    },
    error(message: string) {
      this.push('error', message)
    },
    info(message: string) {
      this.push('info', message)
    },
    dismiss(id: number) {
      this.items = this.items.filter((t) => t.id !== id)
    },
  },
})
