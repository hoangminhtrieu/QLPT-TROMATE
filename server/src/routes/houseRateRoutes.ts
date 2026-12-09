import { Router, type Response, type NextFunction } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../index.js'
import type { AuthRequest } from '../middleware/authMiddleware.js'
import { validate } from '../utils/validation.js'

const router = Router({ mergeParams: true })
const electricRateSchema = z.object({
  price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/).refine((amount) => Number(amount) > 0),
  effectiveFrom: z.iso.date().refine((date) => date >= '1000-01-01'),
})
const waterRateSchema = electricRateSchema.extend({
  billingMode: z.enum(['METERED', 'PER_PERSON']),
})
const rateKind = z.enum(['electric', 'water'])
const rateFields = { id: true, price: true, effectiveFrom: true, billingMode: true } as const

router.get('/:kind', async (req: AuthRequest, res, next) => {
  const kind = rateKind.safeParse(req.params.kind)
  if (!kind.success) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND' } })
  try {
    const house = await prisma.house.findUnique({
      where: { id: Number(req.params.id), ownerId: req.user!.id },
      select: {
        name: true,
        utilityRates: {
          where: { type: kind.data === 'electric' ? 'ELECTRIC' : 'WATER' },
          orderBy: { effectiveFrom: 'desc' },
          select: rateFields,
        },
      },
    })
    if (!house) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND' } })
    res.json({ success: true, data: { houseName: house.name, rates: house.utilityRates } })
  } catch (error) {
    next(error)
  }
})

function createRate(type: 'ELECTRIC' | 'WATER') {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const input = req.body as z.infer<typeof electricRateSchema> & Partial<z.infer<typeof waterRateSchema>>
    try {
      const rate = await prisma.utilityRate.create({
        data: {
          house: { connect: { id: Number(req.params.id), ownerId: req.user!.id } },
          type,
          price: input.price,
          effectiveFrom: new Date(input.effectiveFrom + 'T00:00:00.000Z'),
          billingMode: input.billingMode,
        },
        select: rateFields,
      })
      res.status(201).json({ success: true, data: rate })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') return res.status(404).json({ success: false, error: { code: 'NOT_FOUND' } })
        if (error.code === 'P2002') {
          return res.status(409).json({ success: false, error: { code: 'RATE_DATE_EXISTS' } })
        }
      }
      next(error)
    }
  }
}

router.post('/electric', validate(electricRateSchema), createRate('ELECTRIC'))
router.post('/water', validate(waterRateSchema), createRate('WATER'))

export default router
