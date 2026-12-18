import type { NextFunction, Request, RequestHandler, Response } from 'express'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function errorBody(code: string, message: string) {
  return { error: { code, message } }
}

type Handler = (req: Request, res: Response, next: NextFunction) => unknown

/** Enveloppe un handler Express 4 pour attraper erreurs sync et rejets de promesses. */
export function h(handler: Handler): RequestHandler {
  return (req, res, next) => {
    try {
      const result = handler(req, res, next)
      if (result && typeof (result as Promise<unknown>).catch === 'function') {
        ;(result as Promise<unknown>).catch(next)
      }
    } catch (err) {
      next(err)
    }
  }
}
