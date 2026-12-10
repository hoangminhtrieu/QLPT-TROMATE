import { ErrorRequestHandler, Response, Router } from 'express'
import { z } from 'zod'
import { AuthRequest, authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import { validate } from '../utils/validation.js'
import {
  addAdjustment,
  createMeter,
  getPreviousReading,
  getRoomUtilityHistory,
  getTenantContractUtilities,
  recordReading,
  updateMeterThreshold,
  UtilityError,
} from '../services/utilityService.js'

const router = Router()
const periodMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Kỳ phải theo định dạng YYYY-MM')
const positiveInt = z.number().int().min(1).max(2_147_483_647)

function handle(action: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: AuthRequest, res: Response, next: (error?: unknown) => void) => {
    void action(req, res).catch(next)
  }
}

function parseId(value: string) {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
    throw new UtilityError(400, 'VALIDATION_ERROR', 'Mã không hợp lệ')
  }
  return Number(value)
}

router.use(authMiddleware)

// US-051 & US-052: Create meter
router.post(
  '/meters',
  roleMiddleware(['LANDLORD']),
  validate(
    z.object({
      roomId: positiveInt,
      type: z.enum(['ELECTRIC', 'WATER']),
      meterCode: z.string().trim().min(1).max(60),
      billingMode: z.enum(['METERED', 'PER_PERSON']).optional(),
      startedAt: z.iso.date({ error: 'Ngày bắt đầu không hợp lệ' }).transform((v) => new Date(v)),
      alertThresholdPct: z.number().int().min(1).max(1000).optional(),
    }),
  ),
  handle(async (req, res) => {
    const meter = await createMeter(req.user!.id, req.body)
    res.status(201).json({ success: true, data: meter })
  }),
)

// US-060: Update anomaly threshold
router.patch(
  '/meters/:id/threshold',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ alertThresholdPct: z.number().int().min(1).max(1000) })),
  handle(async (req, res) => {
    const meter = await updateMeterThreshold(req.user!.id, parseId(req.params.id), req.body.alertThresholdPct)
    res.json({ success: true, data: meter })
  }),
)

// US-055: Auto-fetch previous reading
router.get(
  '/rooms/:roomId/previous',
  roleMiddleware(['LANDLORD']),
  handle(async (req, res) => {
    const roomId = parseId(req.params.roomId)
    const meterId = parseId(String(req.query.meterId || ''))
    const data = await getPreviousReading(req.user!.id, roomId, meterId)
    res.json({ success: true, data })
  }),
)

// US-053, US-054, US-056, US-060: Record reading
router.post(
  '/readings',
  roleMiddleware(['LANDLORD']),
  validate(
    z.object({
      meterId: positiveInt,
      periodMonth,
      currentIndex: z.number().min(0).max(999_999_999),
      previousIndex: z.number().min(0).max(999_999_999).optional(),
      isReset: z.boolean().optional(),
      resetReason: z.string().trim().max(500).optional(),
      resetEvidence: z.string().trim().max(500).optional(),
    }),
  ),
  handle(async (req, res) => {
    const reading = await recordReading(req.user!.id, req.body)
    res.status(201).json({ success: true, data: reading })
  }),
)

// US-057: Room utility history (LANDLORD owner or authorized COLLABORATOR)
router.get(
  '/rooms/:roomId/history',
  roleMiddleware(['LANDLORD', 'COLLABORATOR']),
  handle(async (req, res) => {
    const data = await getRoomUtilityHistory(req.user!.id, req.user!.roles, parseId(req.params.roomId))
    res.json({ success: true, data })
  }),
)

// US-058: Add periodic surcharge or discount
router.post(
  '/adjustments',
  roleMiddleware(['LANDLORD']),
  validate(
    z.object({
      roomId: positiveInt,
      periodMonth,
      description: z.string().trim().min(1).max(255),
      amount: z.number().refine((v) => v !== 0, 'Số tiền phải khác 0'),
    }),
  ),
  handle(async (req, res) => {
    const adj = await addAdjustment(req.user!.id, req.body)
    res.status(201).json({ success: true, data: adj })
  }),
)

// US-059: Tenant transparent view
router.get(
  '/tenant/contracts/:contractId',
  roleMiddleware(['TENANT', 'SEEKER', 'LANDLORD']),
  handle(async (req, res) => {
    const data = await getTenantContractUtilities(req.user!.id, parseId(req.params.contractId))
    res.json({ success: true, data })
  }),
)

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof UtilityError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  return next(err)
}
router.use(errorHandler)

export default router
