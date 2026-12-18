import { defineStore } from 'pinia'
import { API } from '../api/endpoints'
import { ApiError } from '../api/client'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as string | null,
    registered: null as boolean | null,
    checked: false,
    initError: null as string | null,
    busy: false,
  }),
  actions: {
    async init(force = false): Promise<void> {
      if (this.checked && !force) return
      if (force) {
        this.checked = false
        this.registered = null
      }
      this.initError = null
      try {
        const status = await API.authStatus()
        this.registered = status.registered
        this.user = null
        if (status.registered) {
          try {
            const me = await API.me()
            this.user = me.username
          } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
              this.user = null
            } else {
              throw err
            }
          }
        }
      } catch (err) {
        this.initError = err instanceof Error ? err.message : 'Serveur injoignable.'
        this.registered = null
      } finally {
        this.checked = true
      }
    },

    async login(username: string, password: string): Promise<void> {
      const result = await API.login(username, password)
      this.user = result.username
      this.registered = true
    },

    async register(username: string, password: string): Promise<void> {
      const result = await API.register(username, password)
      this.user = result.username
      this.registered = true
    },

    async logout(): Promise<void> {
      try {
        await API.logout()
      } catch {
        // le cookie expirera de toute façon côté client
      }
      this.user = null
    },

    reset(): void {
      this.user = null
    },
  },
})
