import { Router } from 'express'
import * as authController from '../controllers/authController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()

router.post('/register', authController.register)
router.post('/login', authController.login)
router.post('/logout', authMiddleware, authController.logout)
router.get('/me', authMiddleware, authController.me)
router.post('/forgot-password', authController.forgotPassword)
router.post('/reset-password', authController.resetPassword)
router.patch('/profile', authMiddleware, authController.updateProfile)
router.patch('/roles/:id', authMiddleware, authController.updateUserRoles)

// US-019: Session management routes
router.get('/sessions', authMiddleware, authController.getSessions)
router.delete('/sessions/:sessionId', authMiddleware, authController.deleteSession)
router.delete('/sessions', authMiddleware, authController.deleteAllSessions)

export default router
