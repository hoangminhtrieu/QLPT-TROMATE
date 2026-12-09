import { Router } from 'express'
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import { updateUserRoles } from '../controllers/authController.js'

const router = Router()

// US-015: Assign multiple roles to an account (ADMIN only)
router.patch('/:id/roles', authMiddleware, roleMiddleware(['ADMIN']), updateUserRoles)

export default router
