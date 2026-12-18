import jwt from 'jsonwebtoken'

export interface TokenPayload {
  sub: string
  iat: number
  exp: number
}

export function signToken(username: string, secret: string): string {
  return jwt.sign({ sub: username }, secret, { algorithm: 'HS256', expiresIn: '30m' })
}

export function verifyToken(token: string, secret: string): TokenPayload | null {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    if (typeof payload === 'string' || !payload.sub || typeof payload.exp !== 'number') {
      return null
    }
    return { sub: String(payload.sub), iat: Number(payload.iat ?? 0), exp: payload.exp }
  } catch {
    return null
  }
}
