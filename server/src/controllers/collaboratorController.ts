import { Request, Response, NextFunction } from 'express'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export interface CollaboratorHousesRequest {
  user: {
    id: number
    email: string
    roles: string[]
  }
}

/**
 * Get all houses that the current user is collaborator of
 * CTV can see rooms from these houses only
 */
export async function getCollaboratorHouses(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    }

    // Get all houses user is collaborator of
    const houses = await prisma.houseCollaborator.findMany({
      where: { userId, house: { status: 'ACTIVE' } },
      include: {
        house: {
          include: {
            rooms: {
              where: {
                isHidden: false,
                status: { not: 'DELETED' },
              },
              select: {
                id: true,
                roomNumber: true,
                monthlyRent: true,
                area: true,
                status: true,
                description: true,
              },
            },
          },
        },
      },
    })

    // Transform to flat list of houses with rooms
    const result = houses.map((h) => ({
      houseId: h.house.id,
      name: h.house.name,
      address: h.house.address,
      latitude: h.house.latitude,
      longitude: h.house.longitude,
      rooms: h.house.rooms,
    }))

    res.json({
      success: true,
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Get rooms from houses user is collaborator of
 * Simplified endpoint for CTV to see available rooms
 */
export async function getCollaboratorRooms(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated',
        },
      })
    }

    // Get all rooms from houses user is collaborator of
    const rooms = await prisma.room.findMany({
      where: {
        house: {
          status: 'ACTIVE',
          collaborators: {
            some: { userId },
          },
        },
        isHidden: false,
      },
      include: {
        house: {
          select: {
            id: true,
            name: true,
            address: true,
          },
        },
      },
    })

    res.json({
      success: true,
      data: rooms,
    })
  } catch (error) {
    next(error)
  }
}
