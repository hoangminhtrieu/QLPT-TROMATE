import { Router, type Response } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../index.js'
import type { AuthRequest } from '../middleware/authMiddleware.js'
import { logAuditEvent } from '../services/auditService.js'
import { validate } from '../utils/validation.js'

const router = Router({ mergeParams: true })
const grantSchema = z.object({ email: z.string().trim().email().max(255) })
const publicUser = { id: true, fullName: true, email: true } as const
const staff = { user: { select: publicUser } } as const

function fail(res: Response, status: number, code: string) {
  return res.status(status).json({ success: false, error: { code } })
}

router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const house = await prisma.house.findUnique({
      where: { id: Number(req.params.id), ownerId: req.user!.id },
      select: { name: true, collaborators: { select: staff, orderBy: { id: 'asc' } } },
    })
    if (!house) return fail(res, 404, 'NOT_FOUND')
    res.json({ success: true, data: { houseName: house.name, staff: house.collaborators.map(({ user }) => user) } })
  } catch (error) {
    next(error)
  }
})

router.post('/', validate(grantSchema), async (req: AuthRequest, res, next) => {
  const ownerId = req.user!.id
  const houseId = Number(req.params.id)
  const scope = { id: houseId, ownerId }
  try {
    const house = await prisma.house.findUnique({ where: scope, select: { id: true } })
    if (!house) return fail(res, 404, 'NOT_FOUND')

    const user = await prisma.user.findUnique({
      where: { email: req.body.email, status: 'ACTIVE' },
      select: { id: true, roles: true },
    })
    if (!user || user.id === ownerId || !user.roles.split(',').includes('COLLABORATOR')) {
      return fail(res, 422, 'COLLABORATOR_REQUIRED')
    }
    const assignment = await prisma.houseCollaborator.create({
      data: { house: { connect: scope }, user: { connect: { id: user.id, status: 'ACTIVE' } } },
      select: staff,
    })
    await logAuditEvent({
      userId: ownerId, action: 'COLLABORATOR_ADDED', resource: 'house', resourceId: houseId,
      changes: { collaboratorId: user.id },
    })
    res.status(201).json({ success: true, data: assignment.user })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') return fail(res, 409, 'COLLABORATOR_ALREADY_ASSIGNED')
      if (error.code === 'P2025') return fail(res, 404, 'NOT_FOUND')
    }
    next(error)
  }
})

router.delete('/:userId', async (req: AuthRequest, res, next) => {
  const userId = Number(req.params.userId)
  if (!/^[1-9]\d*$/.test(req.params.userId) || userId > 2_147_483_647) {
    return fail(res, 400, 'VALIDATION_ERROR')
  }
  const houseId = Number(req.params.id)
  const ownerId = req.user!.id
  try {
    const result = await prisma.houseCollaborator.deleteMany({ where: { houseId, userId, house: { ownerId } } })
    if (!result.count) return fail(res, 404, 'NOT_FOUND')
    await logAuditEvent({
      userId: ownerId, action: 'COLLABORATOR_REMOVED', resource: 'house', resourceId: houseId,
      changes: { collaboratorId: userId },
    })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

export default router
