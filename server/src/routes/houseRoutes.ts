import { Router } from 'express'
import { authMiddleware } from '../middleware/authMiddleware.js'
import * as houseController from '../controllers/houseController.js'

const router = Router()

// US-021: Create a new house (LANDLORD only)
router.post('/', authMiddleware, houseController.createHouse)

// US-021: Get current user's houses
router.get('/', authMiddleware, houseController.getMyHouses)

// US-022: Update house information
router.put('/:id', authMiddleware, houseController.updateHouse)

// US-023: Deactivate a house
router.patch('/:id/deactivate', authMiddleware, houseController.deactivateHouse)

// US-024: Search and filter houses
router.get('/search', authMiddleware, houseController.searchHouses)

export default router
