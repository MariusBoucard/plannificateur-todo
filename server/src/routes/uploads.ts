import fs from 'node:fs'
import fsPromises from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import multer from 'multer'
import type { Request, Response, NextFunction } from 'express'
import { getData, uploadPath } from '../db.js'
import { config, uploadsDirPath } from '../config.js'
import { ApiError } from '../errors.js'
import { IMAGE_RE } from '../schemas.js'
import { requireAuth } from '../auth/middleware.js'

const MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(config.dataDir, 'uploads')),
    filename: (_req, file, cb) => {
      const ext = MIME_EXT[file.mimetype] ?? '.bin'
      cb(null, `${randomUUID()}${ext}`)
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (MIME_EXT[file.mimetype]) cb(null, true)
    else cb(new Error('UNSUPPORTED_IMAGE_TYPE'))
  },
})

export function isValidUploadName(name: string): boolean {
  return IMAGE_RE.test(name)
}

export function assertUploadExists(name: string): void {
  if (!isValidUploadName(name)) {
    throw new ApiError(400, 'VALIDATION_ERROR', "Nom d'image invalide.")
  }
  if (!fs.existsSync(uploadPath(name))) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Image introuvable.')
  }
}

/** Supprime le fichier si plus aucun widget ne le référence. */
export async function removeUploadIfOrphan(name: string): Promise<void> {
  const data = getData()
  if (!data) return
  if (data.widgets.some((w) => w.image === name)) return
  await fsPromises.unlink(uploadPath(path.basename(name))).catch(() => undefined)
}

/** Délai de grâce avant qu'un fichier non référencé soit considéré comme orphelin. */
export const ORPHAN_GRACE_MS = 60 * 60 * 1000
export const ORPHAN_CLEANUP_INTERVAL_MS = 60 * 60 * 1000

let cleanupRunning = false

/**
 * Supprime les fichiers du dossier uploads qu'aucun widget ne référence et dont
 * la dernière modification date de plus que ORPHAN_GRACE_MS.
 *
 * Le délai de grâce protège :
 * - un fichier tout juste uploadé mais pas encore attaché au widget (formulaire ouvert) ;
 * - une image fraîchement attachée : la référence n'apparaît en mémoire qu'après
 *   l'écriture réussie du fichier de données, donc le fichier est encore récent.
 *
 * Retourne le nombre de fichiers supprimés.
 */
export async function cleanupOrphanUploads(now = Date.now()): Promise<number> {
  if (cleanupRunning) return 0
  cleanupRunning = true
  try {
    const data = getData()
    const referenced = new Set<string>()
    for (const widget of data?.widgets ?? []) {
      if (widget.image) referenced.add(widget.image)
    }

    let entries: fs.Dirent[]
    try {
      entries = await fsPromises.readdir(uploadsDirPath(), { withFileTypes: true })
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return 0
      throw err
    }

    let removed = 0
    for (const entry of entries) {
      if (!entry.isFile() || referenced.has(entry.name)) continue
      const full = uploadPath(entry.name)
      try {
        const stat = await fsPromises.stat(full)
        if (now - stat.mtimeMs < ORPHAN_GRACE_MS) continue
        await fsPromises.unlink(full)
        removed += 1
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          console.warn(`[uploads] Nettoyage impossible pour ${entry.name} :`, err)
        }
      }
    }
    return removed
  } finally {
    cleanupRunning = false
  }
}

/** Lance le nettoyage des orphelins au démarrage puis périodiquement (sans bloquer l'arrêt du processus). */
export async function startOrphanUploadCleanup(): Promise<void> {
  const run = () =>
    cleanupOrphanUploads().then(
      (removed) => {
        if (removed > 0) console.log(`[server] ${removed} image(s) orpheline(s) supprimée(s).`)
      },
      (err: unknown) => console.warn('[server] Nettoyage des images orphelines impossible :', err),
    )
  await run()
  setInterval(() => void run(), ORPHAN_CLEANUP_INTERVAL_MS).unref()
}

/**
 * Vérifie que le contenu du fichier correspond bien au type d'image déclaré
 * (signature binaire), et pas seulement à l'en-tête MIME envoyé par le client.
 */
async function hasImageSignature(filePath: string, ext: string): Promise<boolean> {
  const handle = await fsPromises.open(filePath, 'r')
  try {
    const buf = Buffer.alloc(12)
    const { bytesRead } = await handle.read(buf, 0, 12, 0)
    const ascii = (start: number, end: number) => buf.toString('ascii', start, end)
    switch (ext) {
      case '.png':
        return (
          bytesRead >= 8 &&
          buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        )
      case '.jpg':
      case '.jpeg':
        return bytesRead >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
      case '.gif':
        return bytesRead >= 6 && (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a')
      case '.webp':
        return bytesRead >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP'
      default:
        return false
    }
  } finally {
    await handle.close()
  }
}

const router = Router()

router.post('/uploads', requireAuth, (req: Request, res: Response, next: NextFunction) => {
  upload.single('image')(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Image trop lourde (5 Mo max).'))
          return
        }
        next(new ApiError(400, 'VALIDATION_ERROR', "Upload d'image invalide."))
        return
      }
      if (err instanceof Error && err.message === 'UNSUPPORTED_IMAGE_TYPE') {
        next(
          new ApiError(
            400,
            'VALIDATION_ERROR',
            "Type d'image non supporté (JPEG, PNG, WebP ou GIF).",
          ),
        )
        return
      }
      next(err)
      return
    }
    if (!req.file) {
      next(new ApiError(400, 'VALIDATION_ERROR', 'Aucun fichier reçu (champ « image »).'))
      return
    }

    const file = req.file
    const ext = path.extname(file.filename).toLowerCase()
    hasImageSignature(file.path, ext)
      .then(async (valid) => {
        if (!valid) {
          await fsPromises.unlink(file.path).catch(() => undefined)
          next(new ApiError(400, 'VALIDATION_ERROR', "Fichier image invalide (contenu non reconnu)."))
          return
        }
        res.status(201).json({
          filename: file.filename,
          url: `/uploads/${file.filename}`,
        })
      })
      .catch(next)
  })
})

export default router
