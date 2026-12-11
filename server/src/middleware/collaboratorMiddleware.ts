import { Request, Response, NextFunction } from 'express'
import { PrismaClient } from '@prisma/client'
import { AuthRequest } from './authMiddleware.js'

const prisma = new PrismaClient()

/**
 * Verify user is a collaborator of the house
 * CTV (COLLABORATOR role) can only access houses they are assigned to
 */
export async function collaboratorMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = (req as AuthRequest).user
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' }
      })
    }

    // Check if user is COLLABORATOR
    const isCollaborator = user.roles.includes('COLLABORATOR')
    if (!isCollaborator) {
      return next() // Not a collaborator, skip this middleware
    }

    const { id } = req.params
    const houseId = parseInt(id, 10)

    if (!houseId || isNaN(houseId)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid house id' }
      })
    }

    // Check if user is an ACTIVE collaborator of this house (INVITED / REVOKED links grant nothing)
    const collaborator = await prisma.houseCollaborator.findFirst({
      where: {
        userId: user.id,
        houseId,
        status: 'ACTIVE'
      }
    })

    if (!collaborator) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Access denied: you are not a collaborator of this house' }
      })
    }

    // Attach house info to request
    (req as any).houseId = houseId

    next()
  } catch (error) {
    console.error('Collaborator middleware error:', error)
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Collaborator verification failed' }
    })
  }
}

/**
 * Get all houses that user is collaborator of
 */
export async function getCollaboratorHouses(userId: number) {
  return prisma.houseCollaborator.findMany({
    where: { userId, status: 'ACTIVE' },
    include: { house: true }
  })
}
