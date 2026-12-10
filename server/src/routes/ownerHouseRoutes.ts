import { Router } from 'express'
import { z } from 'zod'
import { AuthRequest, authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import {
  createHouse, deactivateOwnedHouse, getHousesByOwner, getOwnedHouseBankAccount,
  saveOwnedHouseBankAccount, searchOwnedHouses, updateOwnedHouse,
} from '../services/houseService.js'
import { validate } from '../utils/validation.js'
import houseRateRoutes from './houseRateRoutes.js'
import houseFeeRoutes from './houseFeeRoutes.js'
import houseStaffRoutes from './houseStaffRoutes.js'
import ownerRoomRoutes from './ownerRoomRoutes.js'
import { getHouseOverview } from '../services/houseOverview.js'

const router = Router()
const createHouseSchema = z.object({
  name: z.string().trim().min(1).max(255),
  address: z.string().trim().min(1).max(500),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
})
const editHouseSchema = createHouseSchema.extend({
  name: z.string({ error: 'Vui lòng nhập tên khu trọ' }).trim()
    .min(1, 'Vui lòng nhập tên khu trọ').max(255, 'Tên khu trọ tối đa 255 ký tự'),
  address: z.string({ error: 'Vui lòng nhập địa chỉ' }).trim()
    .min(1, 'Vui lòng nhập địa chỉ').max(500, 'Địa chỉ tối đa 500 ký tự'),
  latitude: z.number({ error: 'Vĩ độ phải là số' })
    .min(-90, 'Vĩ độ phải nằm trong khoảng -90 đến 90')
    .max(90, 'Vĩ độ phải nằm trong khoảng -90 đến 90').nullish(),
  longitude: z.number({ error: 'Kinh độ phải là số' })
    .min(-180, 'Kinh độ phải nằm trong khoảng -180 đến 180')
    .max(180, 'Kinh độ phải nằm trong khoảng -180 đến 180').nullish(),
})
const houseSearchSchema = z.object({
  name: z.string().trim().max(255).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  page: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(2_147_483_647)).default(1),
  pageSize: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(50)).default(10),
})
const bankAccountSchema = z.object({
  bankCode: z.string().trim().regex(/^\d{6}$/, 'Mã BIN phải gồm 6 chữ số'),
  bankAccountNo: z.string().trim().regex(/^\d{6,19}$/, 'Số tài khoản phải gồm 6 đến 19 chữ số'),
})

router.use(authMiddleware, roleMiddleware(['LANDLORD']))

router.param('id', (_req, res, next, value: string) => {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Mã khu trọ không hợp lệ' },
    })
  }
  next()
})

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

router.get('/search', async (req: AuthRequest, res, next) => {
  const query = houseSearchSchema.safeParse(req.query)
  if (!query.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Bộ lọc hoặc thông tin phân trang không hợp lệ',
        details: query.error.flatten().fieldErrors,
      },
    })
  }

  try {
    const result = await searchOwnedHouses(req.user!.id, query.data)
    res.json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
})

router.get('/overview', async (req: AuthRequest, res, next) => {
  try {
    const overview = await getHouseOverview(req.user!.id)
    res.json({ success: true, data: overview })
  } catch (error) {
    next(error)
  }
})

router.route('/:id/bank-account')
  .all((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  .get(async (req: AuthRequest, res, next) => {
    try {
      const account = await getOwnedHouseBankAccount(Number(req.params.id), req.user!.id)
      if (!account) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Không tìm thấy khu trọ' },
        })
      }
      res.json({ success: true, data: account })
    } catch (error) {
      next(error)
    }
  })
  .put(validate(bankAccountSchema), async (req: AuthRequest, res, next) => {
    try {
      const account = await saveOwnedHouseBankAccount(Number(req.params.id), req.user!.id, req.body)
      if (!account) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Không tìm thấy khu trọ' },
        })
      }
      res.json({ success: true, data: account })
    } catch (error) {
      next(error)
    }
  })

router.put('/:id', validate(editHouseSchema), async (req: AuthRequest, res, next) => {
  try {
    const house = await updateOwnedHouse(Number(req.params.id), req.user!.id, req.body)
    if (!house) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Không tìm thấy khu trọ' },
      })
    }
    res.json({ success: true, data: house })
  } catch (error) {
    next(error)
  }
})

router.patch('/:id/deactivate', async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id)
    const result = await deactivateOwnedHouse(id, req.user!.id)

    if (result === 'not-found') {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Không tìm thấy khu trọ' },
      })
    }
    if (result === 'already-inactive') {
      return res.status(409).json({
        success: false,
        error: { code: 'HOUSE_ALREADY_INACTIVE', message: 'Khu trọ đã ngưng hoạt động' },
      })
    }
    res.json({ success: true, data: { id, status: 'INACTIVE' } })
  } catch (error) {
    next(error)
  }
})

router.use('/:id/utility-rates', houseRateRoutes)
router.use('/:id/service-fees', houseFeeRoutes)
router.use('/:id/staff', houseStaffRoutes)
router.use('/:id/rooms', ownerRoomRoutes)

export default router
