import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import type { AppData } from '../../../shared/types.js'
import { getData, hasData, persist, setData } from '../db.js'
import { ApiError, h } from '../errors.js'
import { credentialsSchema, loginSchema, parse } from '../schemas.js'
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
} from '../auth/middleware.js'
import type { Request, Response } from 'express'

const router = Router()

const MAX_ATTEMPTS = 10
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000

interface AttemptState {
  count: number
  resetAt: number
}

const attempts = new Map<string, AttemptState>()

// Hash factice pour garder un temps de réponse comparable quand aucun compte n'existe.
const DUMMY_HASH = bcrypt.hashSync('plannificateur-timing-guard', 12)

let registering = false

function clientKey(ip: string | undefined): string {
  return ip ?? 'unknown'
}

/** Purge les entrées expirées pour que la table de limitation ne grossisse pas indéfiniment. */
function pruneAttempts(now: number): void {
  if (attempts.size < 1000) return
  for (const [key, state] of attempts) {
    if (state.resetAt <= now) attempts.delete(key)
  }
}

router.get(
  '/status',
  h((_req, res) => {
    res.json({ registered: hasData() })
  }),
)

router.post(
  '/register',
  h(async (req, res) => {
    if (hasData() || registering) {
      throw new ApiError(409, 'ALREADY_REGISTERED', 'Un compte existe déjà sur ce serveur.')
    }
    const { username, password } = parse(credentialsSchema, req.body)

    registering = true
    try {
      const passwordHash = await bcrypt.hash(password, 12)
      if (hasData()) {
        throw new ApiError(409, 'ALREADY_REGISTERED', 'Un compte existe déjà sur ce serveur.')
      }
      const next: AppData = {
        schemaVersion: 1,
        auth: {
          username,
          passwordHash,
          jwtSecret: randomBytes(32).toString('hex'),
          createdAt: new Date().toISOString(),
        },
        widgets: [],
      }
      setData(next)
      try {
        await persist()
      } catch (err) {
        setData(null)
        throw err
      }
      setAuthCookie(res, username, next.auth.jwtSecret, req.secure)
      res.status(201).json({ username })
    } finally {
      registering = false
    }
  }),
)

router.post(
  '/login',
  h(async (req, res) => {
    const key = clientKey(req.ip)
    const now = Date.now()
    pruneAttempts(now)
    const state = attempts.get(key)
    if (state && state.resetAt <= now) {
      attempts.delete(key)
    } else if (state && state.count >= MAX_ATTEMPTS) {
      throw new ApiError(
        429,
        'TOO_MANY_ATTEMPTS',
        'Trop de tentatives. Réessayez dans quelques minutes.',
      )
    }

    const { username, password } = parse(loginSchema, req.body)
    const data = getData()
    const hash = data?.auth.passwordHash ?? DUMMY_HASH
    const match = await bcrypt.compare(password, hash)
    const ok = Boolean(data) && match && username === data?.auth.username

    if (!ok) {
      const current = attempts.get(key) ?? { count: 0, resetAt: now + ATTEMPT_WINDOW_MS }
      current.count += 1
      attempts.set(key, current)
    }
    if (!ok || !data) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Identifiant ou mot de passe incorrect.')
    }

    attempts.delete(key)
    setAuthCookie(res, data.auth.username, data.auth.jwtSecret, req.secure)
    res.json({ username: data.auth.username })
  }),
)

router.post(
  '/logout',
  h((req: Request, res: Response) => {
    clearAuthCookie(res, req.secure)
    res.status(204).end()
  }),
)

router.get(
  '/me',
  requireAuth,
  h((req, res) => {
    res.json({ username: req.user })
  }),
)

export default router
