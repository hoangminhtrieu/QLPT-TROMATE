import { Request, Response, NextFunction } from 'express'
import * as houseService from '../services/houseService.js'

export interface CreateHouseRequest {
  body: {
    name: string
    address: string
    latitude?: number
    longitude?: number
    bankAccountNo?: string
  }
}

export interface UpdateHouseRequest {
  params: {
    id: string
  }
  body: {
    name?: string
    address?: string
    latitude?: number
    longitude?: number
    bankAccountNo?: string
  }
}

/**
 * US-021: Create a new house
 * Only LANDLORD can create houses
 */
export async function createHouse(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id
    const roles = (req as any).user?.roles

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    // Check if user has LANDLORD role
    if (!roles || !roles.includes('LANDLORD')) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only LANDLORD can create houses' },
      })
    }

    const input = req.body as CreateHouseRequest['body']

    const house = await houseService.createHouse(userId, input)

    res.status(201).json({
      success: true,
      data: house,
      message: 'House created successfully',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * US-021: Get current user's houses
 */
export async function getMyHouses(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    const houses = await houseService.getHousesByOwner(userId)

    res.json({
      success: true,
      data: houses,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * US-022: Update house information
 * Only owner can update
 */
export async function updateHouse(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id
    const houseId = parseInt(req.params.id, 10)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    if (Number.isNaN(houseId) || houseId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid house id' },
      })
    }

    // Verify ownership before update
    const existing = await houseService.getHouseById(houseId)
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'House not found' },
      })
    }

    if (existing.ownerId !== userId) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only update your own houses' },
      })
    }

    const input = req.body as UpdateHouseRequest['body']

    const house = await houseService.updateHouse(houseId, input)

    if (!house) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'House not found' },
      })
    }

    res.json({
      success: true,
      data: house,
      message: 'House updated successfully',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * US-023: Deactivate a house
 * Only owner can deactivate
 */
export async function deactivateHouse(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id
    const houseId = parseInt(req.params.id, 10)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    if (Number.isNaN(houseId) || houseId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid house id' },
      })
    }

    // Verify ownership
    const existing = await houseService.getHouseById(houseId)
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'House not found' },
      })
    }

    if (existing.ownerId !== userId) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only deactivate your own houses' },
      })
    }

    const success = await houseService.deactivateHouse(houseId)

    if (!success) {
      return res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message: 'House is already inactive' },
      })
    }

    res.json({
      success: true,
      message: 'House deactivated successfully',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * US-024: Search and filter houses (paginated)
 */
export async function searchHouses(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id
    const ownerId = req.query.ownerId ? parseInt(req.query.ownerId as string, 10) : undefined
    const name = req.query.name as string | undefined
    const address = req.query.address as string | undefined
    const status = req.query.status as string | undefined
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10
    const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      })
    }

    // If no ownerId specified, use current user's ID (own houses only)
    const searchOwnerId = ownerId || userId

    const { houses, totalCount } = await houseService.searchHouses({
      ownerId: searchOwnerId,
      name,
      address,
      status,
      limit,
      offset,
    })

    res.json({
      success: true,
      data: {
        houses,
        pagination: {
          totalCount,
          limit,
          offset,
          totalPages: Math.ceil(totalCount / limit),
        },
      },
    })
  } catch (error) {
    next(error)
  }
}
