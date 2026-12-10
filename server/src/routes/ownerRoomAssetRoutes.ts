import { ErrorRequestHandler, raw, Router } from 'express'
import { z } from 'zod'
import { AuthRequest } from '../middleware/authMiddleware.js'
import {
  addRoomPhoto, createRoomHandover, deleteRoomPhoto, getRoomInventory, getRoomPhoto, listRoomPhotos,
  maxPhotoBytes, maxRoomPhotos, photoContentType, reorderRoomPhotos, saveRoomInventory,
} from '../services/roomAssetService.js'
import { validate } from '../utils/validation.js'

const router = Router({ mergeParams: true })
const photoId = z.number().int().min(1).max(2_147_483_647)
const assetName = z.string().trim().min(1).max(100)
const inventorySchema = z.object({
  amenities: z.array(assetName).max(100),
  assets: z.array(z.object({ name: assetName, quantity: z.number().int().min(1).max(2_147_483_647) })).max(100),
})

function roomScope(req: AuthRequest) {
  return { id: Number(req.params.roomId), houseId: Number(req.params.id), ownerId: req.user!.id }
}

router.param('photoId', (_req, res, next, value: string) => {
  if (!/^[1-9]\d*$/.test(value) || !photoId.safeParse(Number(value)).success) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Mã ảnh không hợp lệ' } })
  }
  next()
})

router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  next()
})

router.get('/photos', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await listRoomPhotos(roomScope(req)) })
  } catch (error) { next(error) }
})

router.post('/photos', raw({ type: () => true, limit: maxPhotoBytes, inflate: false }), async (req: AuthRequest, res, next) => {
  try {
    const contentType = Buffer.isBuffer(req.body) ? photoContentType(req.body) : null
    if (!contentType || !req.is(contentType)) {
      return res.status(415).json({ success: false, error: { code: 'PHOTO_TYPE', message: 'Chỉ nhận ảnh JPEG, PNG hoặc WebP hợp lệ' } })
    }
    res.status(201).json({ success: true, data: await addRoomPhoto(roomScope(req), req.body, contentType) })
  } catch (error) { next(error) }
})

router.put('/photos/order', validate(z.object({ ids: z.array(photoId).max(maxRoomPhotos) })), async (req: AuthRequest, res, next) => {
  try {
    await reorderRoomPhotos(roomScope(req), req.body.ids)
    res.status(204).end()
  } catch (error) { next(error) }
})

router.get('/photos/:photoId', async (req: AuthRequest, res, next) => {
  try {
    const photo = await getRoomPhoto(roomScope(req), Number(req.params.photoId))
    res.type(photo.contentType).send(photo.content)
  } catch (error) { next(error) }
})

router.delete('/photos/:photoId', async (req: AuthRequest, res, next) => {
  try {
    await deleteRoomPhoto(roomScope(req), Number(req.params.photoId))
    res.status(204).end()
  } catch (error) { next(error) }
})

router.get('/inventory', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await getRoomInventory(roomScope(req)) })
  } catch (error) { next(error) }
})

router.put('/inventory', validate(inventorySchema), async (req: AuthRequest, res, next) => {
  try {
    await saveRoomInventory(roomScope(req), req.body)
    res.status(204).end()
  } catch (error) { next(error) }
})

router.post('/handovers', validate(z.object({ handoverOn: z.iso.date(), confirmedBy: assetName })), async (req: AuthRequest, res, next) => {
  try {
    const record = await createRoomHandover(roomScope(req), new Date(req.body.handoverOn), req.body.confirmedBy)
    res.status(201).json({ success: true, data: record })
  } catch (error) { next(error) }
})

const mediaError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ success: false, error: { code: 'PHOTO_TOO_LARGE', message: 'Mỗi ảnh tối đa 2 MB' } })
  }
  if (error.type === 'encoding.unsupported') {
    return res.status(415).json({ success: false, error: { code: 'PHOTO_ENCODING', message: 'Định dạng truyền ảnh không được hỗ trợ' } })
  }
  next(error)
}
router.use(mediaError)

export default router
