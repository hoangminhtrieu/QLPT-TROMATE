import { Router } from 'express'
import { authMiddleware } from '../middleware/authMiddleware.js'
import * as collaboratorController from '../controllers/collaboratorController.js'

const router = Router()

// US-017: CTV only can view rooms from houses they are assigned to
router.get('/houses', authMiddleware, collaboratorController.getCollaboratorHouses)
router.get('/rooms', authMiddleware, collaboratorController.getCollaboratorRooms)

export default router
