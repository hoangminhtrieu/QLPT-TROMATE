import { ErrorRequestHandler, Response, Router } from 'express'
import { z } from 'zod'
import { AuthRequest, authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js'
import {
  activateContract, addOccupant, ContractError, dismissContractAlert, endContract, listContractAlerts,
  listOwnerContracts, listTenantContracts, recordDepositEntry, renewContract, saveAlertThreshold, startDraft,
} from '../services/contractService.js'
import { validate } from '../utils/validation.js'

const router = Router()
const owner = Router()
const tenant = Router()
const calendarDate = z.iso.date({ error: 'Ngày không hợp lệ' }).transform((value) => new Date(value))
const amount = z.number().int().min(0).max(999_999_999_999_999)
const email = z.string().trim().toLowerCase().pipe(z.email().max(255))
const shortText = z.string().trim().min(1).max(100)
const draft = z.object({
  roomId: z.number().int().min(1).max(2_147_483_647),
  tenantEmail: email,
  startDate: calendarDate,
  endDate: calendarDate,
  monthlyRent: amount.min(1),
  deposit: amount,
}).refine(({ startDate, endDate }) => startDate < endDate, { error: 'Ngày kết thúc phải sau ngày bắt đầu', path: ['endDate'] })

function handle(action: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: AuthRequest, res: Response, next: (error?: unknown) => void) => {
    void action(req, res).catch(next)
  }
}

owner.param('id', (_req, res, next, id: string) => {
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2_147_483_647) {
    return next(new ContractError(400, 'VALIDATION_ERROR', 'Mã hợp đồng không hợp lệ'))
  }
  next()
})

owner.get('/', handle(async (req, res) => {
  res.json({ success: true, data: await listOwnerContracts(req.user!.id) })
}))
owner.post('/', validate(draft), handle(async (req, res) => {
  res.status(201).json({ success: true, data: await startDraft(req.user!.id, req.body) })
}))
owner.get('/alerts', handle(async (req, res) => {
  res.json({ success: true, data: await listContractAlerts(req.user!.id) })
}))
owner.put('/alerts/settings', validate(z.object({ days: z.number().int().min(0).max(365) })), handle(async (req, res) => {
  await saveAlertThreshold(req.user!.id, req.body.days)
  res.status(204).end()
}))
owner.put('/:id/alerts/dismiss', validate(z.object({ endDate: calendarDate })), handle(async (req, res) => {
  await dismissContractAlert(req.user!.id, Number(req.params.id), req.body.endDate)
  res.status(204).end()
}))
owner.post('/:id/occupants', validate(z.object({ email })), handle(async (req, res) => {
  await addOccupant(req.user!.id, Number(req.params.id), req.body.email)
  res.status(204).end()
}))
owner.post('/:id/activate', handle(async (req, res) => {
  await activateContract(req.user!.id, Number(req.params.id))
  res.status(204).end()
}))
owner.post('/:id/renew', validate(z.object({ endDate: calendarDate })), handle(async (req, res) => {
  await renewContract(req.user!.id, Number(req.params.id), req.body.endDate)
  res.status(204).end()
}))
owner.post('/:id/end', validate(z.object({
  endedOn: calendarDate, reason: z.string().trim().min(1).max(500), confirmedBy: shortText,
})), handle(async (req, res) => {
  await endContract(req.user!.id, Number(req.params.id), req.body.endedOn, req.body.reason, req.body.confirmedBy)
  res.status(204).end()
}))
owner.post('/:id/deposits', validate(z.object({
  kind: z.enum(['RECEIPT', 'REFUND']), amount, occurredOn: calendarDate, voucher: shortText, confirmedBy: shortText,
})), handle(async (req, res) => {
  await recordDepositEntry(req.user!.id, Number(req.params.id), req.body)
  res.status(204).end()
}))
tenant.get('/', handle(async (req, res) => {
  res.json({ success: true, data: await listTenantContracts(req.user!.id) })
}))

router.use(authMiddleware)
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  next()
})
router.use('/owner', roleMiddleware(['LANDLORD']), owner)
router.use('/mine', roleMiddleware(['TENANT']), tenant)
const failure: ErrorRequestHandler = (error, _req, res, next) => {
  if (!(error instanceof ContractError)) return next(error)
  res.status(error.status).json({ success: false, error: { code: error.code, message: error.message } })
}
router.use(failure)

export default router
