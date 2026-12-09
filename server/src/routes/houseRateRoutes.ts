import { Router } from 'express'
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

router.get('/electric', async (req: AuthRequest, res, next) => {
  try {
    const house = await prisma.house.findUnique({
      where: { id: Number(req.params.id), ownerId: req.user!.id },
      select: {
        name: true,
        utilityRates: {
          where: { type: 'ELECTRIC' },
          orderBy: { effectiveFrom: 'desc' },
          select: { id: true, price: true, effectiveFrom: true },
        },
      },
    })
    if (!house) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND' } })
    res.json({ success: true, data: { houseName: house.name, rates: house.utilityRates } })
  } catch (error) {
    next(error)
  }
})

router.post('/electric', validate(electricRateSchema), async (req: AuthRequest, res, next) => {
  const input = req.body as z.infer<typeof electricRateSchema>
  try {
    const rate = await prisma.utilityRate.create({
      data: {
        house: { connect: { id: Number(req.params.id), ownerId: req.user!.id } },
        type: 'ELECTRIC',
        price: input.price,
        effectiveFrom: new Date(input.effectiveFrom + 'T00:00:00.000Z'),
      },
      select: { id: true, price: true, effectiveFrom: true },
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
})

export default router
