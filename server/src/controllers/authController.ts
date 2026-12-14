import { Request, Response, NextFunction } from 'express'
import { PrismaClient } from '@prisma/client'
import * as authService from '../services/authService.js'
import { generateResetPasswordEmail, getEmailAdapter } from '../utils/emailAdapter.js'
import { rateLimitMiddleware, clearRateLimitStore, getRateLimitStatus } from '../middleware/rateLimitMiddleware.js'
import { logAuditEvent } from '../services/auditService.js'

const prisma = new PrismaClient()

// Track failed login attempts per IP (in-memory, for US-018 brute force protection)
// Key: IP address, Value: { count, resetTime }
interface FailedLoginRecord {
  count: number
  resetTime: number
}
const failedLoginStore = new Map<string, FailedLoginRecord>()

// Configuration (override with LOGIN_RATE_LIMIT_WINDOW_MS / LOGIN_RATE_LIMIT_MAX)
const RATE_LIMIT_WINDOW_MS = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000) // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 5) // failed attempts per window

// Export clear function for testing
export function clearFailedLoginStore(): void {
  failedLoginStore.clear()
}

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
  headers?: {
    'user-agent'?: string
  }
}

export interface ForgotPasswordRequest {
  body: {
    email: string
  }
}

export interface ResetPasswordRequest {
  body: {
    token: string
    newPassword: string
  }
}

export interface UpdateProfileRequest {
  body: {
    fullName?: string
    avatarUrl?: string
    phone?: string | null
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
    if (error instanceof Error && error.message.startsWith('Invalid roles')) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: error.message },
      })
    }
    next(error)
  }
}

/**
 * Login user with brute force protection (US-018)
 */
export async function login(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown'
  const now = Date.now()
  let record = failedLoginStore.get(ip)

  // Check and reset expired record
  if (record && now > record.resetTime) {
    failedLoginStore.delete(ip)
    record = undefined
  }

  // Get current count or initialize
  if (!record) {
    record = { count: 0, resetTime: now + RATE_LIMIT_WINDOW_MS }
  }

  // Temporary lock (US-018): once the failure budget is exhausted, further attempts are refused
  // BEFORE credentials are evaluated, so a correct guess cannot succeed while locked.
  if (record.count > RATE_LIMIT_MAX_ATTEMPTS) {
    const retryAfter = Math.max(1, Math.ceil((record.resetTime - now) / 1000))
    res.set('Retry-After', retryAfter.toString())
    return res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Too many login attempts. Please try again in ${retryAfter} seconds.`,
      },
    })
  }

  try {
    const input = req.body as authService.LoginInput
    const requestInfo = {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip || req.socket.remoteAddress || 'unknown',
    }

    const result = await authService.login(input, requestInfo)

    // Successful login - clear all failed attempts
    failedLoginStore.delete(ip)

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
    // Failed login - increment counter
    record.count++
    failedLoginStore.set(ip, record)

    if (record.count > RATE_LIMIT_MAX_ATTEMPTS) {
      const retryAfter = Math.ceil((record.resetTime - now) / 1000)
      res.set('Retry-After', retryAfter.toString())
      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Too many login attempts. Please try again in ${retryAfter} seconds.`,
        },
      })
    }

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
  const token = (req as any).user?.token // token from JWT payload

  if (userId && token) {
    await authService.logout(userId, token)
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

/**
 * Forgot password - send reset link
 * Never reveals if email exists (security by obscurity)
 */
export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = req.body as ForgotPasswordRequest['body']

    if (!email) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Email is required',
        },
      })
    }

    // Check rate limit (returns early if user doesn't exist)
    await authService.checkResetRateLimit(email)

    // Get user to create token for
    const existingUser = await authService.getUserByEmail(email)
    if (existingUser) {
      const rawToken = await authService.createResetPasswordToken(existingUser.id)

      // Generate email content (email param unused in function)
      const emailContent = generateResetPasswordEmail(
        rawToken,
        existingUser.fullName || existingUser.email
      )

      // Send email using configured adapter
      const emailAdapter = getEmailAdapter()
      await emailAdapter.sendEmail({
        to: existingUser.email,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
      })
    }

    // Always return success to prevent email enumeration
    res.json({
      success: true,
      message: 'If your email is registered, you will receive a reset link shortly.',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Reset password with token
 */
export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, newPassword } = req.body as ResetPasswordRequest['body']

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Token and new password are required',
        },
      })
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Password must be at least 8 characters',
        },
      })
    }

    const userId = await authService.validateResetToken(token)

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired reset token',
        },
      })
    }

    await authService.completePasswordReset(userId, newPassword)

    res.json({
      success: true,
      message: 'Password reset successfully. You can now log in with your new password.',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Update user profile (fullName, avatarUrl)
 */
export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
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

    const { fullName, avatarUrl, phone } = req.body as UpdateProfileRequest['body']

    // Validate input (US-014: length + format; avatar must be an http(s) or in-app image URL)
    let normalizedName: string | undefined
    if (fullName !== undefined) {
      const trimmedName = typeof fullName === 'string' ? fullName.trim() : ''
      if (trimmedName.length < 2 || trimmedName.length > 100 || /[<>]/.test(trimmedName)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Full name must be 2-100 characters and must not contain < or >',
          },
        })
      }
      normalizedName = trimmedName
    }

    if (avatarUrl !== undefined && avatarUrl !== '') {
      const imageUrl = /^(https?:\/\/[^\s<>"'`\\]+|\/images\/[A-Za-z0-9._/-]+)\.(png|jpe?g|webp|gif)(\?[^\s<>"'`\\]*)?$/i
      if (typeof avatarUrl !== 'string' || avatarUrl.length > 500 || !imageUrl.test(avatarUrl)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Avatar URL must be an http(s) or /images/ link to a png, jpg, jpeg, webp or gif image (max 500 characters)',
          },
        })
      }
    }

    let normalizedPhone: string | null | undefined
    if (phone !== undefined) {
      if (phone === null || phone === '') {
        normalizedPhone = null
      } else {
        const cleaned = typeof phone === 'string' ? phone.trim().replace(/\s+/g, '') : ''
        if (!/^[0-9+]{9,15}$/.test(cleaned)) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Số điện thoại phải gồm từ 9 đến 15 chữ số hợp lệ',
            },
          })
        }
        const conflict = await prisma.user.findFirst({
          where: { phone: cleaned, NOT: { id: userId } },
          select: { id: true },
        })
        if (conflict) {
          return res.status(409).json({
            success: false,
            error: {
              code: 'PHONE_ALREADY_IN_USE',
              message: 'Số điện thoại này đã được liên kết với một tài khoản khác',
            },
          })
        }
        normalizedPhone = cleaned
      }
    }

    await authService.updateUserProfile(userId, {
      fullName: normalizedName,
      avatarUrl,
      ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
    })

    res.json({
      success: true,
      message: 'Profile updated successfully',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * US-015: Update roles for a user account (ADMIN only)
 */
export async function updateUserRoles(req: Request, res: Response, next: NextFunction) {
  try {
    const targetUserId = parseInt(req.params.id, 10)
    if (Number.isNaN(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid user id' },
      })
    }

    const { roles } = req.body as { roles: string[] }
    if (!Array.isArray(roles) || roles.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'roles must be a non-empty array' },
      })
    }

    const requester = (req as any).user

    // Get old roles before update
    const oldUser = await prisma.user.findUnique({ where: { id: targetUserId } })
    const oldRoles = oldUser?.roles?.split(',') || []

    const updated = await authService.updateUserRoles(targetUserId, roles, requester.roles)

    // Log the audit event
    await logAuditEvent({
      userId: requester.id,
      action: 'ROLE_ASSIGNED',
      resource: 'user',
      resourceId: targetUserId,
      changes: {
        oldValue: oldRoles,
        newValue: roles,
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    })

    res.json({
      success: true,
      data: updated,
      message: 'Roles updated successfully',
    })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'User not found') {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'User not found' },
        })
      }
      if (error.message.startsWith('Invalid roles') || error.message === 'At least one role is required' || error.message.startsWith('Only ADMIN')) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: error.message },
        })
      }
    }
    next(error)
  }
}

/**
 * US-019: Get current user's active sessions
 */
export async function getSessions(req: Request, res: Response, next: NextFunction) {
  try {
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

    const sessions = await authService.getUserSessions(userId)
    const currentToken = (req as any).user?.token as string | undefined

    // Never return the bearer token of any session (it would be a ready-made credential if the response leaked).
    res.json({
      success: true,
      data: sessions.map((s) => {
        const { sessionToken, ...safe } = s as typeof s & { sessionToken?: string }
        return { ...safe, isCurrent: Boolean(currentToken && sessionToken === currentToken) }
      }),
    })
  } catch (error) {
    next(error)
  }
}

/**
 * US-019: Delete a specific session
 */
export async function deleteSession(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id
    const sessionId = req.params.sessionId

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    // Verify session belongs to user
    const session = await prisma.session.findFirst({
      where: { id: sessionId, userId },
    })

    if (!session) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Session not found' },
      })
    }

    await authService.deleteSession(sessionId)
    res.json({
      success: true,
      message: 'Session deleted successfully',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * US-019: Delete all sessions for current user
 */
export async function deleteAllSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    await authService.deleteUserSessions(userId)
    res.json({
      success: true,
      message: 'All sessions deleted successfully',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Authenticated password change from Account Center
 */
export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id as number | undefined
    const currentToken = (req as any).user?.token as string | undefined
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    const { currentPassword, newPassword, revokeOtherSessions } = (req.body || {}) as {
      currentPassword?: string
      newPassword?: string
      revokeOtherSessions?: boolean
    }

    if (!currentPassword || !newPassword || typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới' },
      })
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Mật khẩu mới phải có từ 8 đến 128 ký tự' },
      })
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Mật khẩu mới phải khác mật khẩu hiện tại' },
      })
    }

    try {
      await authService.changeUserPassword(
        userId,
        currentPassword,
        newPassword,
        currentToken,
        Boolean(revokeOtherSessions)
      )
    } catch (err: any) {
      if (err?.message === 'INVALID_CURRENT_PASSWORD') {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Mật khẩu hiện tại không chính xác' },
        })
      }
      throw err
    }

    await logAuditEvent({
      userId,
      action: 'PASSWORD_CHANGED',
      resource: 'user',
      resourceId: userId,
      changes: { revokeOtherSessions: Boolean(revokeOtherSessions) },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    })

    return res.json({
      success: true,
      message: 'Đổi mật khẩu thành công',
    })
  } catch (error) {
    next(error)
  }
}
