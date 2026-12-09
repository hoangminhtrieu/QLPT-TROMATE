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
