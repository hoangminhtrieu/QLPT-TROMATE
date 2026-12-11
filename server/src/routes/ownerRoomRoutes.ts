import { ErrorRequestHandler, Router } from 'express'
import { z } from 'zod'
import { AuthRequest } from '../middleware/authMiddleware.js'
import { createOwnerRoom, editOwnerRoom, getOwnerRoomHistory, listOwnerRooms, RoomError, setRoomMaintenance, setRoomVisibility } from '../services/roomService.js'
import { validate } from '../utils/validation.js'
import ownerRoomAssetRoutes from './ownerRoomAssetRoutes.js'

const router = Router({ mergeParams: true })
const nonNegative = z.number().min(0, 'Giá trị phải lớn hơn hoặc bằng 0')
const createRoom = z.object({
  roomNumber: z.string().trim().min(1, 'Vui lòng nhập số phòng').max(50),
  monthlyRent: nonNegative,
  area: nonNegative.max(3.4e38),
})
const editRoom = z.object({
  description: z.string().trim().max(4000).nullable(),
  monthlyRent: nonNegative,
  area: nonNegative.max(3.4e38).nullable().optional(),
  capacity: z.number().int().min(1).max(2_147_483_647).nullable(),
})

router.param('roomId', (_req, res, next, value: string) => {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Mã phòng không hợp lệ' } })
  }
  next()
})

router.get('/', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await listOwnerRooms(Number(req.params.id), req.user!.id) })
  } catch (error) { next(error) }
})

router.post('/', validate(createRoom), async (req: AuthRequest, res, next) => {
  try {
    res.status(201).json({ success: true, data: await createOwnerRoom(Number(req.params.id), req.user!.id, req.body) })
  } catch (error) { next(error) }
})

router.put('/:roomId', validate(editRoom), async (req: AuthRequest, res, next) => {
  try {
    await editOwnerRoom(Number(req.params.id), req.user!.id, Number(req.params.roomId), req.body)
    res.status(204).end()
  } catch (error) { next(error) }
})

router.get('/:roomId/history', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await getOwnerRoomHistory(Number(req.params.id), req.user!.id, Number(req.params.roomId)) })
  } catch (error) { next(error) }
})

router.patch('/:roomId/maintenance', validate(z.object({ maintenance: z.boolean() })), async (req: AuthRequest, res, next) => {
  try {
    await setRoomMaintenance(Number(req.params.id), req.user!.id, Number(req.params.roomId), req.body.maintenance)
    res.status(204).end()
  } catch (error) { next(error) }
})

router.patch('/:roomId/visibility', validate(z.object({ isHidden: z.boolean() })), async (req: AuthRequest, res, next) => {
  try {
    await setRoomVisibility(Number(req.params.id), req.user!.id, Number(req.params.roomId), req.body.isHidden)
    res.status(204).end()
  } catch (error) { next(error) }
})

router.use('/:roomId', ownerRoomAssetRoutes)

const roomErrorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (!(error instanceof RoomError)) return next(error)
  res.status(error.status).json({ success: false, error: { code: error.code, message: error.message } })
}
router.use(roomErrorHandler)

export default router
