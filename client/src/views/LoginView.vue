<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useToastsStore } from '../stores/toasts'

const router = useRouter()
const auth = useAuthStore()
const toasts = useToastsStore()

const username = ref('')
const password = ref('')
const confirm = ref('')
const error = ref<string | null>(null)
const busy = ref(false)

const isRegister = computed(() => auth.registered === false)
const loading = computed(() => !auth.checked || (auth.registered === null && !auth.initError))

async function retry(): Promise<void> {
  error.value = null
  await auth.init(true)
  if (auth.user) void router.push('/')
}

async function submit(): Promise<void> {
  error.value = null
  if (isRegister.value && password.value !== confirm.value) {
    error.value = 'Les deux mots de passe ne correspondent pas.'
    return
  }
  busy.value = true
  try {
    if (isRegister.value) {
      await auth.register(username.value.trim(), password.value)
      toasts.success('Compte créé. Bienvenue !')
    } else {
      await auth.login(username.value.trim(), password.value)
    }
    await router.push('/')
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Connexion impossible.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login-wrap cork-surface">
    <div class="login-card">
      <div class="pin" aria-hidden="true"></div>

      <p class="font-hand text-[18px] font-semibold tracking-[0.18em] text-[#8a6a4a] uppercase">
        Plannificateur
      </p>
      <h1 class="font-hand mt-1 mb-4 text-[46px] leading-none font-bold text-ink">
        {{ isRegister ? 'Première visite' : 'Bon retour' }}
      </h1>

      <div v-if="loading" class="flex flex-col items-center gap-3 py-8 text-sm text-ink-soft">
        <span class="spinner border-[rgba(90,70,45,0.25)] border-t-[#5a4f43]"></span>
        <span>Vérification du serveur…</span>
      </div>

      <div v-else-if="auth.initError" class="flex flex-col gap-4">
        <p class="form-error">Impossible de joindre le serveur : {{ auth.initError }}</p>
        <button type="button" class="btn btn-primary w-full" @click="retry">Réessayer</button>
      </div>

      <form v-else class="flex flex-col gap-4" @submit.prevent="submit">
        <div v-if="isRegister" class="login-banner">
          <span>
            Aucun compte n'existe encore sur ce serveur. Créez le vôtre pour commencer.
          </span>
        </div>

        <label class="field">
          <span class="field-label">Identifiant</span>
          <input
            v-model="username"
            class="input"
            type="text"
            name="username"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            required
            maxlength="40"
            placeholder="3 à 40 caractères : lettres, chiffres, . _ -"
          />
        </label>

        <label class="field">
          <span class="field-label">Mot de passe</span>
          <input
            v-model="password"
            class="input"
            type="password"
            name="password"
            :autocomplete="isRegister ? 'new-password' : 'current-password'"
            required
            maxlength="200"
            :placeholder="isRegister ? '8 caractères minimum' : ''"
          />
        </label>

        <label v-if="isRegister" class="field">
          <span class="field-label">Confirmer le mot de passe</span>
          <input
            v-model="confirm"
            class="input"
            type="password"
            name="confirm"
            autocomplete="new-password"
            required
            maxlength="200"
          />
        </label>

        <p v-if="error" class="form-error">{{ error }}</p>

        <button type="submit" class="btn btn-primary mt-1 w-full" :disabled="busy">
          {{
            busy
              ? isRegister
                ? 'Création du compte…'
                : 'Connexion…'
              : isRegister
                ? 'Créer mon compte'
                : 'Se connecter'
          }}
        </button>
      </form>

      <p class="mt-5 text-center text-[11.5px] leading-relaxed text-ink-soft">
        Un seul compte, stocké sur ce serveur. Aucun mot de passe oublié.
      </p>
    </div>
  </div>
</template>
