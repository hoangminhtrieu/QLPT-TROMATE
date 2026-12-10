import { ErrorRequestHandler, Response, Router } from 'express'
import { z } from 'zod'
import { AuthRequest, authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import { validate } from '../utils/validation.js'
import {
  confirmOwnerPayment,
  getInvoiceVietQr,
  getOwnerPaymentReport,
  getReminderSettings,
  listOwnerPayments,
  listTenantPayments,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PaymentError,
  recordOwnerDirectPayment,
  rejectOwnerPayment,
  reverseOwnerPayment,
  runUnpaidReminders,
  saveReminderSettings,
  submitTenantPaymentReport,
} from '../services/paymentService.js'

const router = Router()
const positiveInt = z.number().int().min(1).max(2_147_483_647)
const isoDateOpt = z.iso.date().transform((v) => new Date(v + 'T00:00:00.000Z')).optional()
const isoDateEndOpt = z.iso.date().transform((v) => new Date(v + 'T23:59:59.999Z')).optional()
const periodMonthOpt = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Kỳ phải theo định dạng YYYY-MM').optional()

function handle(action: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: AuthRequest, res: Response, next: (error?: unknown) => void) => {
    void action(req, res).catch(next)
  }
}

function parseId(value: string, label = 'Mã dữ liệu') {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
    throw new PaymentError(400, 'VALIDATION_ERROR', `${label} không hợp lệ`)
  }
  return Number(value)
}

router.use(authMiddleware)

// US-071: VietQR payload for an unpaid/partially paid invoice (owner or tenant/co-occupant)
router.get(
  '/invoices/:invoiceId/vietqr',
  roleMiddleware(['LANDLORD', 'TENANT', 'SEEKER']),
  handle(async (req, res) => {
    const data = await getInvoiceVietQr(req.user!.id, req.user!.roles, parseId(req.params.invoiceId, 'Mã hóa đơn'))
    res.json({ success: true, data })
  }),
)

// US-073: Tenant reports transfer (creates PENDING_VERIFICATION only)
router.post(
  '/tenant/invoices/:invoiceId/report',
  roleMiddleware(['TENANT', 'SEEKER', 'LANDLORD']),
  validate(
    z.object({
      amount: z.number().positive(),
      bankReference: z.string().trim().max(100).optional(),
      paymentDate: isoDateOpt,
      note: z.string().trim().max(500).optional(),
    }),
  ),
  handle(async (req, res) => {
    const data = await submitTenantPaymentReport(req.user!.id, parseId(req.params.invoiceId, 'Mã hóa đơn'), req.body)
    res.status(201).json({ success: true, data })
  }),
)

// Tenant payment history
router.get(
  '/tenant',
  roleMiddleware(['TENANT', 'SEEKER', 'LANDLORD']),
  handle(async (req, res) => {
    const invoiceId = req.query.invoiceId ? parseId(String(req.query.invoiceId), 'Mã hóa đơn') : undefined
    const data = await listTenantPayments(req.user!.id, invoiceId)
    res.json({ success: true, data })
  }),
)

// US-077: Owner reconciliation list & filters
const ownerListQuery = z.object({
  status: z.enum(PAYMENT_STATUSES).optional(),
  invoiceId: z.coerce.number().int().min(1).max(2_147_483_647).optional(),
  houseId: z.coerce.number().int().min(1).max(2_147_483_647).optional(),
  unreconciled: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  fromDate: isoDateOpt,
  toDate: isoDateEndOpt,
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

router.get(
  '/owner',
  roleMiddleware(['LANDLORD']),
  handle(async (req, res) => {
    const q = ownerListQuery.safeParse(Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')))
    if (!q.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Tham số lọc không hợp lệ', details: q.error.flatten().fieldErrors } })
      return
    }
    const data = await listOwnerPayments(req.user!.id, q.data)
    res.json({ success: true, data })
  }),
)

// US-074 & US-075: Owner records direct full/partial payment
router.post(
  '/owner/invoices/:invoiceId/record',
  roleMiddleware(['LANDLORD']),
  validate(
    z.object({
      amount: z.number().positive(),
      paymentMethod: z.enum(PAYMENT_METHODS).default('BANK_TRANSFER'),
      bankReference: z.string().trim().max(100).optional(),
      paymentDate: isoDateOpt,
      note: z.string().trim().max(500).optional(),
    }),
  ),
  handle(async (req, res) => {
    const data = await recordOwnerDirectPayment(req.user!.id, parseId(req.params.invoiceId, 'Mã hóa đơn'), req.body)
    res.status(201).json({ success: true, data })
  }),
)

// US-074 & US-075: Owner confirms PENDING_VERIFICATION payment
router.post(
  '/owner/:paymentId/confirm',
  roleMiddleware(['LANDLORD']),
  validate(
    z.object({
      amount: z.number().positive().optional(),
      bankReference: z.string().trim().max(100).optional(),
      paymentDate: isoDateOpt,
      note: z.string().trim().max(500).optional(),
    }),
  ),
  handle(async (req, res) => {
    const data = await confirmOwnerPayment(req.user!.id, parseId(req.params.paymentId, 'Mã giao dịch'), req.body)
    res.json({ success: true, data })
  }),
)

// Reject PENDING_VERIFICATION payment
router.post(
  '/owner/:paymentId/reject',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ reason: z.string().trim().min(1).max(500) })),
  handle(async (req, res) => {
    const data = await rejectOwnerPayment(req.user!.id, parseId(req.params.paymentId, 'Mã giao dịch'), req.body.reason)
    res.json({ success: true, data })
  }),
)

// US-076: Reverse CONFIRMED payment with audit trail
router.post(
  '/owner/:paymentId/reverse',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ reason: z.string().trim().min(1).max(500) })),
  handle(async (req, res) => {
    const data = await reverseOwnerPayment(req.user!.id, parseId(req.params.paymentId, 'Mã giao dịch'), req.body.reason)
    res.json({ success: true, data })
  }),
)

// US-079: Unpaid invoice reminder settings & trigger
router.get(
  '/owner/reminders/settings',
  roleMiddleware(['LANDLORD']),
  handle(async (req, res) => {
    res.json({ success: true, data: await getReminderSettings(req.user!.id) })
  }),
)

router.put(
  '/owner/reminders/settings',
  roleMiddleware(['LANDLORD']),
  validate(
    z.object({
      enabled: z.boolean(),
      daysBeforeDue: z.number().int().min(0).max(30),
      minAmount: z.number().min(0),
    }),
  ),
  handle(async (req, res) => {
    res.json({ success: true, data: await saveReminderSettings(req.user!.id, req.body) })
  }),
)

router.post(
  '/owner/reminders/run',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ periodMonth: periodMonthOpt })),
  handle(async (req, res) => {
    res.json({ success: true, data: await runUnpaidReminders(req.user!.id, req.body.periodMonth) })
  }),
)

// US-080: Revenue & debt report
const reportQuery = z.object({
  houseId: positiveInt.optional(),
  fromDate: isoDateOpt,
  toDate: isoDateEndOpt,
})

router.get(
  '/owner/report',
  roleMiddleware(['LANDLORD']),
  handle(async (req, res) => {
    const raw = Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== ''))
    const parsed = reportQuery.safeParse({
      ...raw,
      ...(raw.houseId !== undefined ? { houseId: Number(raw.houseId) } : {}),
    })
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Tham số báo cáo không hợp lệ', details: parsed.error.flatten().fieldErrors } })
      return
    }
    res.json({ success: true, data: await getOwnerPaymentReport(req.user!.id, parsed.data) })
  }),
)

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof PaymentError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  return next(err)
}
router.use(errorHandler)

export default router
