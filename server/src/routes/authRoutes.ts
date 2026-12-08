import { Router } from 'express'
import * as authController from '../controllers/authController.js'

const router = Router()

/**
 * POST /api/v1/auth/register
 * Register new user
 */
router.post('/register', authController.register)

/**
 * POST /api/v1/auth/login
 * Login user
 */
router.post('/login', authController.login)

/**
 * POST /api/v1/auth/logout
 * Logout user (requires auth)
 */
router.post('/logout', authController.logout)

/**
 * GET /api/v1/auth/me
 * Get current user profile (requires auth)
 */
router.get('/me', authController.me)

export default router
