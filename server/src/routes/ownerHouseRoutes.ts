import { Router } from 'express'
import { z } from 'zod'
import { AuthRequest, authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import { createHouse, getHousesByOwner } from '../services/houseService.js'
import { validate } from '../utils/validation.js'

const router = Router()
const createHouseSchema = z.object({
  name: z.string().trim().min(1).max(255),
  address: z.string().trim().min(1).max(500),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
})

router.use(authMiddleware, roleMiddleware(['LANDLORD']))

router.post('/', validate(createHouseSchema), async (req: AuthRequest, res, next) => {
  try {
    const house = await createHouse(req.user!.id, req.body)
    res.status(201).json({ success: true, data: house })
  } catch (error) {
    next(error)
  }
})

router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const houses = await getHousesByOwner(req.user!.id)
    res.json({ success: true, data: houses })
  } catch (error) {
    next(error)
  }
})

export default router
