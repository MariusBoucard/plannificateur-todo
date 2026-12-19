import { reactive, watch } from 'vue'

export const BOARD_W = 3000
export const BOARD_H = 2000

const STORAGE_KEY = 'plannificateur.viewport'

export function clampZoom(z: number): number {
  return Math.min(2, Math.max(0.25, z))
}

function loadViewport(): { tx: number; ty: number; zoom: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const v = JSON.parse(raw) as { tx?: unknown; ty?: unknown; zoom?: unknown }
      if (typeof v.tx === 'number' && typeof v.ty === 'number' && typeof v.zoom === 'number') {
        return { tx: v.tx, ty: v.ty, zoom: clampZoom(v.zoom) }
      }
    }
  } catch {
    // stockage indisponible ou valeur corrompue : on repart des valeurs par défaut
  }
  const small = window.matchMedia('(max-width: 768px)').matches
  // Sur téléphone, cadrage par défaut lisible (les widgets restent lisibles au doigt).
  return small ? { tx: 12, ty: 12, zoom: 0.8 } : { tx: 24, ty: 24, zoom: 0.85 }
}

export const viewport = reactive(loadViewport())

let saveTimer: number | undefined
watch(viewport, () => {
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...viewport }))
    } catch {
      // ignore
    }
  }, 200)
})
