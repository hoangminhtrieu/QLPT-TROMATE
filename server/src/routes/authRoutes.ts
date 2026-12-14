import { Router } from 'express'
import * as authController from '../controllers/authController.js'
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import { ipRateLimit } from '../middleware/rateLimitMiddleware.js'

const router = Router()

// Sign-up abuse guard: configurable, per IP (default 10 sign-ups / hour)
const registerLimiter = ipRateLimit({
  name: 'register',
  max: Number(process.env.REGISTER_RATE_LIMIT_MAX ?? 10),
  windowMs: Number(process.env.REGISTER_RATE_LIMIT_WINDOW_MS ?? 60 * 60 * 1000),
})

router.post('/register', registerLimiter, authController.register)
router.post('/login', authController.login)
router.post('/logout', authMiddleware, authController.logout)
router.get('/me', authMiddleware, authController.me)
router.post('/forgot-password', authController.forgotPassword)
router.post('/reset-password', authController.resetPassword)
router.patch('/profile', authMiddleware, authController.updateProfile)
router.post('/change-password', authMiddleware, authController.changePassword)
router.patch('/roles/:id', authMiddleware, roleMiddleware(['ADMIN']), authController.updateUserRoles)

// US-019: Session management routes
router.get('/sessions', authMiddleware, authController.getSessions)
router.delete('/sessions/:sessionId', authMiddleware, authController.deleteSession)
router.delete('/sessions', authMiddleware, authController.deleteAllSessions)

export default router
