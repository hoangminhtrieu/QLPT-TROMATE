import { Router, type Response } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../index.js'
import type { AuthRequest } from '../middleware/authMiddleware.js'
import { validate } from '../utils/validation.js'

const router = Router({ mergeParams: true })
const calendarDate = z.iso.date().refine((date) => date >= '1000-01-01')
const feeSchema = z.object({
  name: z.string().trim().min(1).max(100),
  unit: z.enum(['HOUSE', 'ROOM', 'PERSON']),
  price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/).refine((value) => Number(value) > 0),
  effectiveFrom: calendarDate,
  effectiveTo: calendarDate,
}).refine((fee) => fee.effectiveTo >= fee.effectiveFrom, { path: ['effectiveTo'] })
const quantity = z.string().regex(/^\d{1,6}$/).transform(Number).pipe(z.number().max(100_000))
const previewSchema = z.object({ date: calendarDate, rooms: quantity, people: quantity })
const feeFields = { id: true, name: true, unit: true, price: true, effectiveFrom: true, effectiveTo: true } as const

function ownedHouse(req: AuthRequest) {
  return { id: Number(req.params.id), ownerId: req.user!.id }
}

function fail(res: Response, status: number, code: string) {
  return res.status(status).json({ success: false, error: { code } })
}

router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const house = await prisma.house.findUnique({
      where: ownedHouse(req),
      select: {
        name: true,
        serviceFees: { orderBy: [{ effectiveFrom: 'desc' }, { id: 'desc' }], select: feeFields },
      },
    })
    if (!house) return fail(res, 404, 'NOT_FOUND')
    res.json({ success: true, data: { houseName: house.name, fees: house.serviceFees } })
  } catch (error) {
    next(error)
  }
})

router.post('/', validate(feeSchema), async (req: AuthRequest, res, next) => {
  const { name, unit, price, effectiveFrom, effectiveTo } = req.body as z.infer<typeof feeSchema>
  const from = new Date(effectiveFrom + 'T00:00:00.000Z')
  const to = new Date(effectiveTo + 'T00:00:00.000Z')
  const ownerScope = ownedHouse(req)
  try {
    const result = await prisma.$transaction(async (tx) => {
      const house = await tx.house.findUnique({ where: ownerScope, select: { id: true } })
      if (!house) return null
      const overlapping = await tx.serviceFee.findFirst({
        where: { houseId: house.id, name, effectiveFrom: { lte: to }, effectiveTo: { gte: from } },
        select: { id: true },
      })
      if (overlapping) return 'overlap'
      return tx.serviceFee.create({
        data: { houseId: house.id, name, unit, price, effectiveFrom: from, effectiveTo: to },
        select: feeFields,
      })
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    if (!result) return fail(res, 404, 'NOT_FOUND')
    if (result === 'overlap') return fail(res, 409, 'FEE_PERIOD_OVERLAP')
    res.status(201).json({ success: true, data: result })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      return fail(res, 409, 'FEE_WRITE_CONFLICT')
    }
    next(error)
  }
})

router.get('/preview', async (req: AuthRequest, res, next) => {
  const query = previewSchema.safeParse(req.query)
  if (!query.success) return fail(res, 400, 'VALIDATION_ERROR')
  const date = new Date(query.data.date + 'T00:00:00.000Z')
  try {
    const house = await prisma.house.findUnique({
      where: ownedHouse(req),
      select: {
        serviceFees: {
          where: { effectiveFrom: { lte: date }, effectiveTo: { gte: date } },
          orderBy: { id: 'asc' },
          select: feeFields,
        },
      },
    })
    if (!house) return fail(res, 404, 'NOT_FOUND')
    const quantities = { HOUSE: 1, ROOM: query.data.rooms, PERSON: query.data.people }
    let total = new Prisma.Decimal(0)
    const fees = house.serviceFees.map((fee) => {
      const quantity = quantities[fee.unit]
      const subtotal = fee.price.mul(quantity)
      total = total.plus(subtotal)
      return { ...fee, quantity, subtotal: subtotal.toFixed(2) }
    })
    res.json({ success: true, data: { fees, total: total.toFixed(2) } })
  } catch (error) {
    next(error)
  }
})

export default router
