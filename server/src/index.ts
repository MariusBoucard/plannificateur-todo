import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import cookieParser from 'cookie-parser'
import type { NextFunction, Request, Response } from 'express'
import { config } from './config.js'
import { initDb } from './db.js'
import { ApiError, errorBody } from './errors.js'
import authRouter from './routes/auth.js'
import widgetsRouter from './routes/widgets.js'
import uploadsRouter, { startOrphanUploadCleanup } from './routes/uploads.js'

const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

async function main(): Promise<void> {
  await initDb()
  await startOrphanUploadCleanup()

  const app = express()
  app.disable('x-powered-by')
  if (config.trustProxy) app.set('trust proxy', 1)

  // En-têtes de sécurité de base sur toutes les réponses.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (config.isProd) res.setHeader('Content-Security-Policy', PROD_CSP)
    next()
  })

  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())

  app.use(
    '/uploads',
    express.static(path.join(config.dataDir, 'uploads'), {
      maxAge: '1d',
      index: false,
      dotfiles: 'deny',
      setHeaders: (res) => {
        // Les fichiers envoyés par l'utilisateur ne doivent jamais être interprétés comme du code.
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox")
      },
    }),
  )
  app.use('/api/auth', authRouter)
  app.use('/api', widgetsRouter)
  app.use('/api', uploadsRouter)

  app.use('/api', (_req, _res, next) => {
    next(new ApiError(404, 'NOT_FOUND', 'Route introuvable.'))
  })

  if (config.isProd && fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist))
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next()
        return
      }
      res.sendFile(path.join(config.clientDist, 'index.html'))
    })
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json(errorBody(err.code, err.message))
      return
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json(errorBody('VALIDATION_ERROR', 'Corps de requête JSON invalide.'))
      return
    }
    if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json(errorBody('PAYLOAD_TOO_LARGE', 'Requête trop volumineuse.'))
      return
    }
    console.error(err)
    res.status(500).json(errorBody('INTERNAL_ERROR', 'Erreur interne du serveur.'))
  })

  app.listen(config.port, config.host, () => {
    const mode = config.isProd ? 'production' : 'développement'
    const shown = config.host === '0.0.0.0' || config.host === '::' ? 'localhost' : config.host
    console.log(`[server] http://${shown}:${config.port} (${mode}) — données : ${config.dataDir}`)
  })
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error('[server] Démarrage impossible :', message)
  process.exit(1)
})
