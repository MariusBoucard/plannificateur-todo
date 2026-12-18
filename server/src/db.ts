import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type { AppData } from '../../shared/types.js'
import { config, dataFilePath, uploadsDirPath } from './config.js'
import { appDataSchema } from './schemas.js'
import { ApiError } from './errors.js'

let data: AppData | null = null
let writeChain: Promise<void> = Promise.resolve()

export async function initDb(): Promise<void> {
  await fs.mkdir(config.dataDir, { recursive: true })
  await fs.mkdir(uploadsDirPath(), { recursive: true })

  const file = dataFilePath()
  let raw: string
  try {
    raw = await fs.readFile(file, 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      data = null
      return
    }
    throw err
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(`Fichier de données illisible (JSON invalide) : ${file}`)
  }

  const version = (parsed as { schemaVersion?: unknown } | null)?.schemaVersion
  if (version !== 1) {
    throw new Error(
      `Version de fichier de données non prise en charge (${String(version)}) : ${file}`,
    )
  }

  const result = appDataSchema.safeParse(parsed)
  if (!result.success) {
    const issue = result.error.issues[0]
    const where = issue?.path.join('.') || '(racine)'
    throw new Error(`Fichier de données invalide (${file}) : ${where} — ${issue?.message}`)
  }

  data = result.data as unknown as AppData
}

export function getData(): AppData | null {
  return data
}

export function hasData(): boolean {
  return data !== null
}

export function setData(next: AppData | null): void {
  data = next
}

export function mutate(): AppData {
  if (!data) {
    throw new ApiError(500, 'NO_DATA', 'Aucune donnée initialisée.')
  }
  return data
}

/**
 * Écriture atomique d'un instantané : fichier temporaire unique -> fsync -> rename.
 * Le nom du temporaire est unique pour qu'un autre processus ne puisse pas écraser
 * le même fichier en cours d'écriture ; le renommage reste atomique.
 */
async function writeSnapshot(snapshot: string): Promise<void> {
  const file = dataFilePath()
  const tmp = `${file}.${randomUUID()}.tmp`
  try {
    const handle = await fs.open(tmp, 'w')
    try {
      await handle.writeFile(snapshot, 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.rename(tmp, file)
  } catch (err) {
    await fs.unlink(tmp).catch(() => undefined)
    throw err
  }
}

/** Écrit l'état courant en mémoire (utilisé lors de la création initiale du compte). */
export function persist(): Promise<void> {
  const current = data
  if (!current) {
    return Promise.reject(new Error("Aucune donnée à écrire."))
  }
  const snapshot = JSON.stringify(current, null, 2) + '\n'
  const run = writeChain.then(() => writeSnapshot(snapshot))
  writeChain = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

/**
 * Transaction sérialisée : clone l'état courant, applique `recipe` sur le brouillon,
 * écrit le fichier, puis remplace l'état en mémoire uniquement si l'écriture a réussi.
 * En cas d'erreur (validation ou disque), l'état en mémoire et le fichier restent inchangés.
 */
export function transact<T>(recipe: (draft: AppData) => T): Promise<T> {
  const run = writeChain.then(async () => {
    const draft = structuredClone(mutate()) as AppData
    const result = recipe(draft)
    await writeSnapshot(JSON.stringify(draft, null, 2) + '\n')
    data = draft
    return result
  })
  writeChain = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

export function uploadPath(filename: string): string {
  return path.join(uploadsDirPath(), filename)
}
