import { Router } from 'express'
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import * as collaboratorController from '../controllers/collaboratorController.js'

const router = Router()

// US-017: CTV only can view rooms from houses they are assigned to
router.use(authMiddleware, roleMiddleware(['COLLABORATOR']))
router.get('/houses', collaboratorController.getCollaboratorHouses)
router.get('/rooms', collaboratorController.getCollaboratorRooms)

export default router
