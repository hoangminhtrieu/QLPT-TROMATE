import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export interface AuthRequest extends Request {
  user?: {
    id: number
    email: string
    roles: string[]
    token?: string
  }
}

/**
 * JWT authentication middleware
 * Verifies token, then checks tokenVersion against DB so logout
 * (which increments tokenVersion) invalidates outstanding tokens.
 */
export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const token =
      req.cookies?.tromate_token ||
      (req.headers.authorization?.replace('Bearer ', '') ?? null)

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    }

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) {
      throw new Error('JWT_SECRET environment variable is not set')
    }

    const decoded = jwt.verify(token, jwtSecret) as {
      id: number
      email: string
      roles: string[]
      tokenVersion: number
      iat: number
      exp: number
    }

    // Server-side check: token still valid (not logged out)
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { tokenVersion: true, status: true },
    })

    if (!user || user.tokenVersion !== decoded.tokenVersion) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Token invalidated',
        },
      })
    }

    // US-019: a session that was individually revoked is kept as a tombstone (expiresAt in the past).
    const revoked = await prisma.session.findFirst({
      where: { userId: decoded.id, sessionToken: token, expiresAt: { lt: new Date() } },
      select: { id: true },
    })
    if (revoked) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session revoked' } })
    }

    if (user.status !== 'ACTIVE') {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Account is not active',
        },
      })
    }

    (req as AuthRequest).user = {
      id: decoded.id,
      email: decoded.email,
      roles: decoded.roles,
      token,
    }

    next()
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token',
      },
    })
  }
}

/**
 * Role-based authorization middleware
 */
export function roleMiddleware(requiredRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthRequest).user

    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    }

    const hasRole = user.roles.some((role: string) =>
      requiredRoles.includes(role)
    )

    if (!hasRole) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      })
    }

    next()
  }
}
