import { Request, Response, NextFunction } from 'express'

// In-memory storage for rate limiting
// Key: IP address, Value: { count, resetTime }
interface RateLimitStoreItem {
  count: number
  resetTime: number
}

const rateLimitStore = new Map<string, RateLimitStoreItem>()

// Configuration
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 5 // 5 failed attempts per window

/**
 * Rate limit middleware for login endpoint
 * Blocks IPs with more than 5 failed login attempts in 15 minutes
 */
export function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown'

  if (typeof ip !== 'string') {
    return next()
  }

  const now = Date.now()
  let record = rateLimitStore.get(ip)

  if (!record || now > record.resetTime) {
    // New window or expired window
    record = {
      count: 0,
      resetTime: now + RATE_LIMIT_WINDOW_MS,
    }
    rateLimitStore.set(ip, record)
  }

  record.count++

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

  next()
}

/**
 * Reset rate limit for a specific IP (useful for testing)
 */
export function resetRateLimit(ip: string): void {
  rateLimitStore.delete(ip)
}

/**
 * Clear all rate limit records (useful for testing)
 */
export function clearRateLimitStore(): void {
  rateLimitStore.clear()
}

/**
 * Generic, configurable fixed-window limiter keyed by client IP (and optional authenticated user id).
 * Used for sign-up and chat message sending; login keeps its own failed-attempt lock in authController (US-018).
 * Counters are in-memory (single process) and reset on restart.
 */
export function ipRateLimit(options: { name: string; max: number; windowMs: number; perUser?: boolean }) {
  const store = new Map<string, RateLimitStoreItem>()
  const max = Number.isFinite(options.max) && options.max > 0 ? options.max : 10
  const windowMs = Number.isFinite(options.windowMs) && options.windowMs > 0 ? options.windowMs : 60_000

  return function limiter(req: Request, res: Response, next: NextFunction) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const userId = options.perUser ? (req as Request & { user?: { id: number } }).user?.id : undefined
    const key = userId ? `u:${userId}` : `ip:${ip}`
    const now = Date.now()
    let record = store.get(key)
    if (!record || now > record.resetTime) {
      record = { count: 0, resetTime: now + windowMs }
      store.set(key, record)
    }
    record.count++
    if (store.size > 5000) {
      for (const [k, v] of store) if (now > v.resetTime) store.delete(k)
    }
    if (record.count > max) {
      const retryAfter = Math.max(1, Math.ceil((record.resetTime - now) / 1000))
      res.set('Retry-After', String(retryAfter))
      return res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMIT_EXCEEDED', message: `Too many requests (${options.name}). Please try again in ${retryAfter} seconds.` },
      })
    }
    next()
  }
}

/**
 * Get current rate limit status for an IP (for debugging)
 */
export function getRateLimitStatus(ip: string): RateLimitStoreItem | undefined {
  const now = Date.now()
  const record = rateLimitStore.get(ip)

  if (!record) {
    return undefined
  }

  if (now > record.resetTime) {
    rateLimitStore.delete(ip)
    return undefined
  }

  return record
}
