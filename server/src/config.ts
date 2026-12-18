import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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

export const config = {
  port: Number(process.env.PORT ?? 3000),
  /** Par défaut, le serveur n'écoute que sur la boucle locale (pas d'exposition réseau). */
  host: process.env.HOST ?? '127.0.0.1',
  /** À activer (TRUST_PROXY=1) uniquement derrière un reverse proxy maîtrisé (HTTPS, X-Forwarded-*). */
  trustProxy: process.env.TRUST_PROXY === '1',
  dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(projectRoot, 'data'),
  isProd: process.env.NODE_ENV === 'production',
  clientDist: path.join(projectRoot, 'client', 'dist'),
}

export const dataFilePath = (): string => path.join(config.dataDir, 'dashboard.json')
export const uploadsDirPath = (): string => path.join(config.dataDir, 'uploads')
