import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Request, Response } from 'express'

const { mockFindMany, mockFindMany: mockRoomFindMany } = vi.hoisted(() => ({
  mockFindMany: vi.fn(),
  mockRoomFindMany: vi.fn(),
}))

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(() => ({
    houseCollaborator: { findMany: mockFindMany },
    room: { findMany: mockRoomFindMany },
  })),
}))

import * as collaboratorController from './collaboratorController.js'

describe('Collaborator Controller', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getCollaboratorHouses', () => {
    it('should return 401 when not authenticated', async () => {
      const req = {} as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorController.getCollaboratorHouses(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should return houses with rooms for collaborator', async () => {
      mockFindMany.mockResolvedValue([
        {
          house: {
            id: 1,
            name: 'House A',
            address: '123 Main St',
            latitude: 10.123,
            longitude: 106.789,
            rooms: [
              { id: 1, roomNumber: '101', monthlyRent: 500, area: 30, status: 'AVAILABLE' },
              { id: 2, roomNumber: '102', monthlyRent: 600, area: 35, status: 'OCCUPIED' },
            ],
          },
        },
      ])

      const req = {
        user: { id: 1, email: 'collaborator@example.com', roles: ['COLLABORATOR'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorController.getCollaboratorHouses(req, res, next)

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: [
          {
            houseId: 1,
            name: 'House A',
            address: '123 Main St',
            latitude: 10.123,
            longitude: 106.789,
            rooms: [
              { id: 1, roomNumber: '101', monthlyRent: 500, area: 30, status: 'AVAILABLE' },
              { id: 2, roomNumber: '102', monthlyRent: 600, area: 35, status: 'OCCUPIED' },
            ],
          },
        ],
      })
    })
  })

  describe('getCollaboratorRooms', () => {
    it('should return 401 when not authenticated', async () => {
      const req = {} as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorController.getCollaboratorRooms(req, res, next)

      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should return rooms from houses user is collaborator of', async () => {
      mockRoomFindMany.mockResolvedValue([
        {
          id: 1,
          roomNumber: '101',
          houseId: 1,
          house: { id: 1, name: 'House A', address: '123 Main St' },
          monthlyRent: 500,
          area: 30,
          status: 'AVAILABLE',
        },
        {
          id: 2,
          roomNumber: '102',
          houseId: 1,
          house: { id: 1, name: 'House A', address: '123 Main St' },
          monthlyRent: 600,
          area: 35,
          status: 'OCCUPIED',
        },
      ])

      const req = {
        user: { id: 1, email: 'collaborator@example.com', roles: ['COLLABORATOR'] },
      } as unknown as Request
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response
      const next = vi.fn()

      await collaboratorController.getCollaboratorRooms(req, res, next)

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: expect.arrayContaining([
          expect.objectContaining({ id: 1, roomNumber: '101' }),
          expect.objectContaining({ id: 2, roomNumber: '102' }),
        ]),
      })
    })
  })
})
