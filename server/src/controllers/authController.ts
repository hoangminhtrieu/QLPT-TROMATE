import { Request, Response, NextFunction } from 'express'
import * as authService from '../services/authService.js'

export interface RegisterRequest {
  body: {
    email: string
    password: string
    fullName: string
    phone?: string
    roles?: string[]
  }
}

export interface LoginRequest {
  body: {
    email: string
    password: string
  }
}

/**
 * Register new user
 */
export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const input = req.body as authService.RegisterInput

    const result = await authService.register(input)

    res.status(201).json({
      success: true,
      data: {
        user: result.user,
        token: result.token,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Login user
 */
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const input = req.body as authService.LoginInput

    const result = await authService.login(input)

    // Set httpOnly cookie with token
    res.cookie('tromate_token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    })

    res.json({
      success: true,
      data: result.user,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Get current user profile
 */
export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    // User is attached by auth middleware
    const userId = (req as any).user?.id

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    }

    const user = await authService.getUserById(userId)

    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'User not found',
        },
      })
    }

    res.json({
      success: true,
      data: user,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Logout user — clears cookie and invalidates token server-side
 */
export async function logout(req: Request, res: Response) {
  const userId = (req as any).user?.id
  if (userId) {
    await authService.invalidateTokens(userId)
  }

  res.clearCookie('tromate_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  })

  res.json({
    success: true,
    message: 'Logged out successfully',
  })
}
