import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { prisma } from '../index.js'

describe('auditController', () => {
  beforeAll(async () => {
    // Clear data
    await prisma.auditLog.deleteMany()
    await prisma.user.deleteMany()
  })

  afterAll(async () => {
    // Clean up
    await prisma.auditLog.deleteMany()
    await prisma.user.deleteMany()
  })

  describe('GET /api/v1/audit-logs', () => {
    it('should validate required fields in audit log', async () => {
      // Create test user
      const testUser = await prisma.user.create({
        data: {
          email: 'admin@test.com',
          passwordHash: 'hashed_password',
          fullName: 'Admin User',
          roles: 'ADMIN',
          status: 'ACTIVE',
        },
      })

      // Create audit logs
      const auditLog = await prisma.auditLog.create({
        data: {
          userId: testUser.id,
          action: 'ROLE_ASSIGNED',
          resource: 'user',
          resourceId: 1,
          ipAddress: '127.0.0.1',
          userAgent: 'test-agent',
        },
      })

      expect(auditLog).toHaveProperty('id')
      expect(auditLog).toHaveProperty('userId')
      expect(auditLog).toHaveProperty('action')
      expect(auditLog).toHaveProperty('resource')
      expect(auditLog).toHaveProperty('createdAt')
    })

    it('should handle audit log with changes JSON', async () => {
      const changes = { oldValue: ['TENANT'], newValue: ['LANDLORD'] }

      const auditLog = await prisma.auditLog.create({
        data: {
          userId: 1,
          action: 'ROLE_ASSIGNED',
          resource: 'user',
          resourceId: 2,
          changes: JSON.stringify(changes),
          ipAddress: '127.0.0.1',
        },
      })

      expect(auditLog.changes).toBe(JSON.stringify(changes))
      const parsed = JSON.parse(auditLog.changes || '{}')
      expect(parsed.oldValue).toEqual(['TENANT'])
      expect(parsed.newValue).toEqual(['LANDLORD'])
    })

    it('should support multiple audit log actions', async () => {
      const actions = ['ROLE_ASSIGNED', 'PASSWORD_RESET', 'COLLABORATOR_ADDED']

      for (const action of actions) {
        await prisma.auditLog.create({
          data: {
            userId: 1,
            action,
            resource: 'user',
          },
        })
      }

      const logs = await prisma.auditLog.findMany({
        where: { userId: 1 },
      })

      const foundActions = logs.map((log) => log.action)
      expect(foundActions).toContain('ROLE_ASSIGNED')
      expect(foundActions).toContain('PASSWORD_RESET')
      expect(foundActions).toContain('COLLABORATOR_ADDED')
    })

    it('should store IP address and user agent', async () => {
      const auditLog = await prisma.auditLog.create({
        data: {
          userId: 1,
          action: 'TEST_ACTION',
          resource: 'user',
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0 Test',
        },
      })

      expect(auditLog.ipAddress).toBe('192.168.1.1')
      expect(auditLog.userAgent).toBe('Mozilla/5.0 Test')
    })

    it('should create audit log with optional fields', async () => {
      const auditLog = await prisma.auditLog.create({
        data: {
          userId: 1,
          action: 'TEST_ACTION',
          resource: 'user',
          // resourceId is optional
          // changes is optional
          // ipAddress is optional
          // userAgent is optional
        },
      })

      expect(auditLog.userId).toBe(1)
      expect(auditLog.action).toBe('TEST_ACTION')
      expect(auditLog.resourceId).toBeNull()
      expect(auditLog.changes).toBeNull()
    })

    it('should properly index audit logs by createdAt', async () => {
      const now = new Date()
      await prisma.auditLog.create({
        data: {
          userId: 1,
          action: 'ACTION_1',
          resource: 'user',
        },
      })

      await new Promise((resolve) => setTimeout(resolve, 10))

      await prisma.auditLog.create({
        data: {
          userId: 1,
          action: 'ACTION_2',
          resource: 'user',
        },
      })

      const logs = await prisma.auditLog.findMany({
        where: { userId: 1 },
        orderBy: { createdAt: 'desc' },
      })

      expect(logs.length).toBeGreaterThanOrEqual(2)
      expect(logs[0].createdAt.getTime()).toBeGreaterThanOrEqual(logs[1].createdAt.getTime())
    })
  })
})
