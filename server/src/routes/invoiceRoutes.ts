import { ErrorRequestHandler, Response, Router } from 'express'
import { z } from 'zod'
import { AuthRequest, authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import { validate } from '../utils/validation.js'
import {
  computeInvoicePreview,
  createDraftInvoice,
  createInvoiceShareLink,
  getPublicInvoiceByToken,
  INVOICE_STATUSES,
  InvoiceError,
  issueInvoice,
  listOwnerInvoices,
  listTenantInvoices,
  replaceInvoice,
  revokeInvoiceShareLinks,
  updateDraftInvoiceAdjustment,
  voidInvoice,
} from '../services/invoiceService.js'
import { ContractError } from '../services/contractService.js'

const router = Router()
const listQuery = z.object({
  periodMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Kỳ phải theo định dạng YYYY-MM').optional(),
  houseId: z.coerce.number().int().min(1).max(2_147_483_647).optional(),
  status: z.enum(INVOICE_STATUSES).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})
const periodMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Kỳ phải theo định dạng YYYY-MM')
const positiveInt = z.number().int().min(1).max(2_147_483_647)

function handle(action: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: AuthRequest, res: Response, next: (error?: unknown) => void) => {
    void action(req, res).catch(next)
  }
}

function parseId(value: string) {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
    throw new InvoiceError(400, 'VALIDATION_ERROR', 'Mã hóa đơn không hợp lệ')
  }
  return Number(value)
}

// US-069: Public lookup by share token (no login required, hides PII)
router.get('/public/:token', handle(async (req, res) => {
  const data = await getPublicInvoiceByToken(req.params.token)
  res.json({ success: true, data })
}))

router.use(authMiddleware)

// US-070: Owner list + filters + pagination + stats
router.get(
  '/owner',
  roleMiddleware(['LANDLORD']),
  handle(async (req, res) => {
    const query = listQuery.safeParse(Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')))
    if (!query.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Tham số lọc không hợp lệ', details: query.error.flatten().fieldErrors },
      })
      return
    }
    const data = await listOwnerInvoices(req.user!.id, query.data)
    res.json({ success: true, data })
  }),
)

// US-065: Preview invoice before creating/issuing
router.post(
  '/owner/preview',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ contractId: positiveInt, periodMonth })),
  handle(async (req, res) => {
    const data = await computeInvoicePreview(req.user!.id, req.body.contractId, req.body.periodMonth)
    res.json({ success: true, data })
  }),
)

// US-061: Create DRAFT invoice
router.post(
  '/owner',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ contractId: positiveInt, periodMonth })),
  handle(async (req, res) => {
    const inv = await createDraftInvoice(req.user!.id, req.body.contractId, req.body.periodMonth)
    res.status(201).json({ success: true, data: inv })
  }),
)

// US-066: Add adjustment only while DRAFT
router.post(
  '/owner/:id/items',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ description: z.string().trim().min(1).max(255), amount: z.number().refine((v) => v !== 0) })),
  handle(async (req, res) => {
    const inv = await updateDraftInvoiceAdjustment(req.user!.id, parseId(req.params.id), req.body.description, req.body.amount)
    res.json({ success: true, data: inv })
  }),
)

// US-066: Issue DRAFT -> ISSUED
router.post(
  '/owner/:id/issue',
  roleMiddleware(['LANDLORD']),
  handle(async (req, res) => {
    const inv = await issueInvoice(req.user!.id, parseId(req.params.id))
    res.json({ success: true, data: inv })
  }),
)

// US-067: VOID invoice
router.post(
  '/owner/:id/replace',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ reason: z.string().trim().min(1).max(500) })),
  handle(async (req, res) => {
    const data = await replaceInvoice(req.user!.id, parseId(req.params.id), req.body.reason)
    res.status(201).json({ success: true, data })
  }),
)

// US-067: VOID invoice
router.post(
  '/owner/:id/void',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ reason: z.string().trim().min(1).max(500) })),
  handle(async (req, res) => {
    const inv = await voidInvoice(req.user!.id, parseId(req.params.id), req.body.reason)
    res.json({ success: true, data: inv })
  }),
)

// US-069: Create / revoke share token
router.post(
  '/owner/:id/share',
  roleMiddleware(['LANDLORD']),
  validate(z.object({ ttlHours: z.number().int().min(1).max(720).optional() })),
  handle(async (req, res) => {
    const data = await createInvoiceShareLink(req.user!.id, parseId(req.params.id), req.body.ttlHours ?? 72)
    res.status(201).json({ success: true, data })
  }),
)

router.delete(
  '/owner/:id/share',
  roleMiddleware(['LANDLORD']),
  handle(async (req, res) => {
    await revokeInvoiceShareLinks(req.user!.id, parseId(req.params.id))
    res.status(204).end()
  }),
)

// US-068: Tenant view own invoices
router.get(
  '/tenant',
  roleMiddleware(['TENANT', 'SEEKER', 'LANDLORD']),
  handle(async (req, res) => {
    const data = await listTenantInvoices(req.user!.id)
    res.json({ success: true, data })
  }),
)

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof InvoiceError || err instanceof ContractError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  return next(err)
}
router.use(errorHandler)

export default router
