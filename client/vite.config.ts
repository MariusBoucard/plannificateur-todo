import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export default defineConfig(({ mode }) => {
  // Lit le .env de la racine du projet (comme le serveur) pour suivre le port de l'API.
  const env = loadEnv(mode, rootDir, '')
  const apiPort = process.env.PORT ?? env.PORT ?? '3000'
  const apiTarget = `http://127.0.0.1:${apiPort}`

  return {
    plugins: [vue(), tailwindcss()],
    server: {
      port: 5173,
      fs: { allow: ['..'] },
      proxy: {
        '/api': apiTarget,
        '/uploads': apiTarget,
      },
    },
  }
})
