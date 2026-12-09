import { Request, Response, NextFunction } from 'express'
import { PrismaClient } from '@prisma/client'
import { AuthRequest } from './authMiddleware.js'

const prisma = new PrismaClient()

export type OwnershipType = 'house' | 'room' | 'contract' | 'invoice'

/**
 * Verify user owns the resource via house ownership chain
 * Houses are owned by LANDLORD users
 * Rooms, Contracts, Invoices belong to houses
 */
export async function ownershipMiddleware(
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

    const { id } = req.params
    const ownershipType = (req as any).ownershipType as OwnershipType

    if (!id || !ownershipType) {
      return res.status(500).json({
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Missing ownership config' }
      })
    }

    let houseOwner: { ownerId: number } | null = null

    switch (ownershipType) {
      case 'house':
        houseOwner = await prisma.house.findFirst({
          where: { id: Number(id) },
          select: { ownerId: true }
        })
        break
      case 'room': {
        const room = await prisma.room.findFirst({
          where: { id: Number(id) },
          select: { house: { select: { ownerId: true } } }
        })
        houseOwner = room ? room.house : null
        break
      }
      case 'contract': {
        const contract = await prisma.contract.findFirst({
          where: { id: Number(id) },
          select: { room: { select: { house: { select: { ownerId: true } } } } }
        })
        houseOwner = contract ? (contract.room as any).house : null
        break
      }
      case 'invoice': {
        const invoice = await prisma.invoice.findFirst({
          where: { id: Number(id) },
          select: { contract: { select: { room: { select: { house: { select: { ownerId: true } } } } } } }
        })
        houseOwner = invoice ? (invoice.contract as any).room?.house : null
        break
      }
    }

    if (!houseOwner) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Resource not found' }
      })
    }

    // Verify ownership: user must be the house owner
    if (houseOwner.ownerId !== user.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Access denied: insufficient permissions' }
      })
    }

    // Attach house info to request for downstream use
    (req as any).house = houseOwner

    next()
  } catch (error) {
    console.error('Ownership middleware error:', error)
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Ownership verification failed' }
    })
  }
}
