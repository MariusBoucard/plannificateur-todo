import type { NextFunction, Request, Response } from 'express'
import type { CookieOptions } from 'express'
import { getData } from '../db.js'
import { ApiError } from '../errors.js'
import { signToken, verifyToken } from './jwt.js'

export const COOKIE_NAME = 'token'

const SESSION_MS = 30 * 60 * 1000
const RENEW_BEFORE_MS = 15 * 60 * 1000

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: string
    }
  }
}

/** `secure` n'est activé que si la requête arrive réellement en HTTPS (direct ou proxy de confiance). */
function cookieOptions(secure: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_MS,
  }
}

export function setAuthCookie(
  res: Response,
  username: string,
  secret: string,
  secure: boolean,
): void {
  res.cookie(COOKIE_NAME, signToken(username, secret), cookieOptions(secure))
}

export function clearAuthCookie(res: Response, secure: boolean): void {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
  })
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const data = getData()
  if (!data) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Authentification requise.'))
    return
  }
  const raw = (req.cookies as Record<string, unknown> | undefined)?.[COOKIE_NAME]
  const token = typeof raw === 'string' ? raw : null
  if (!token) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Authentification requise.'))
    return
  }
  const payload = verifyToken(token, data.auth.jwtSecret)
  if (!payload || payload.sub !== data.auth.username) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Session invalide ou expirée.'))
    return
  }

  req.user = payload.sub

  // Fenêtre glissante : réémet le cookie quand il reste moins de 15 minutes.
  if (payload.exp * 1000 - Date.now() < RENEW_BEFORE_MS) {
    setAuthCookie(res, data.auth.username, data.auth.jwtSecret, req.secure)
  }

  next()
}
