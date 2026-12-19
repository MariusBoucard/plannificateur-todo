import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const here = path.dirname(fileURLToPath(import.meta.url))

function findProjectRoot(start: string): string {
  let dir = start
  for (let i = 0; i < 12; i++) {
    const pkgPath = path.join(dir, 'package.json')
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { workspaces?: unknown }
        if (pkg.workspaces) return dir
      } catch {
        // ignore unreadable package.json
      }
    }
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return process.cwd()
}

const projectRoot = findProjectRoot(here)

// Charge le fichier .env à la racine du projet. Les variables déjà définies
// dans l'environnement (pm2, systemd, ligne de commande) ne sont pas écrasées.
dotenv.config({ path: path.join(projectRoot, '.env'), quiet: true })

export const config = {
  port: Number(process.env.PORT ?? 3000),
  /** Par défaut, le serveur n'écoute que sur la boucle locale (pas d'exposition réseau). */
  host: process.env.HOST ?? '127.0.0.1',
  /** À activer (TRUST_PROXY=1) uniquement derrière un reverse proxy maîtrisé (HTTPS, X-Forwarded-*). */
  trustProxy: process.env.TRUST_PROXY === '1',
  /** Un DATA_DIR relatif est résolu par rapport à la racine du projet. */
  dataDir: process.env.DATA_DIR
    ? path.resolve(projectRoot, process.env.DATA_DIR)
    : path.join(projectRoot, 'data'),
  isProd: process.env.NODE_ENV === 'production',
  clientDist: path.join(projectRoot, 'client', 'dist'),
}

export const dataFilePath = (): string => path.join(config.dataDir, 'dashboard.json')
export const uploadsDirPath = (): string => path.join(config.dataDir, 'uploads')
