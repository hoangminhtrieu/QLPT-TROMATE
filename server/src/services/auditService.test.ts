import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { getAuditLogs } from '../services/auditService.js'
import { prisma } from '../index.js'

describe('auditService', () => {
  beforeAll(async () => {
    // Clear audit logs before tests
    await prisma.auditLog.deleteMany()
  })

  afterAll(async () => {
    // Clean up
    await prisma.auditLog.deleteMany()
  })

  describe('getAuditLogs', () => {
    it('should return empty list when no logs exist', async () => {
      const result = await getAuditLogs({ limit: 50, offset: 0 })
      expect(result.logs).toEqual([])
      expect(result.total).toBe(0)
    })

    it('should create and retrieve audit logs', async () => {
      // Create a test audit log
      await prisma.auditLog.create({
        data: {
          userId: 1,
          action: 'ROLE_ASSIGNED',
          resource: 'user',
          resourceId: 2,
          changes: JSON.stringify({ oldValue: ['TENANT'], newValue: ['LANDLORD'] }),
          ipAddress: '127.0.0.1',
          userAgent: 'test-agent',
        },
      })

      const result = await getAuditLogs({ limit: 50, offset: 0 })
      expect(result.logs).toHaveLength(1)
      expect(result.total).toBe(1)
      expect(result.logs[0].action).toBe('ROLE_ASSIGNED')
      expect(result.logs[0].resource).toBe('user')
    })

    it('should filter by action', async () => {
      await prisma.auditLog.create({
        data: {
          userId: 1,
          action: 'PASSWORD_RESET',
          resource: 'user',
          resourceId: 2,
          ipAddress: '127.0.0.1',
        },
      })

      const result = await getAuditLogs({ action: 'ROLE_ASSIGNED', limit: 50, offset: 0 })
      expect(result.logs).toHaveLength(1)
      expect(result.logs[0].action).toBe('ROLE_ASSIGNED')
    })

    it('should filter by resource', async () => {
      const result = await getAuditLogs({ resource: 'user', limit: 50, offset: 0 })
      expect(result.logs.every((log: any) => log.resource === 'user')).toBe(true)
    })

    it('should support pagination', async () => {
      // Create multiple logs
      for (let i = 0; i < 5; i++) {
        await prisma.auditLog.create({
          data: {
            userId: 1,
            action: 'TEST_ACTION',
            resource: 'user',
            resourceId: i + 10,
          },
        })
      }

      const page1 = await getAuditLogs({ limit: 2, offset: 0 })
      expect(page1.logs).toHaveLength(2)
      expect(page1.total).toBeGreaterThanOrEqual(5)

      const page2 = await getAuditLogs({ limit: 2, offset: 2 })
      expect(page2.logs).toHaveLength(2)
      expect(page1.logs[0].id).not.toBe(page2.logs[0].id)
    })

    it('should parse JSON changes correctly', async () => {
      const result = await getAuditLogs({ limit: 50, offset: 0 })
      const logWithChanges = result.logs.find((log) => log.changes !== null)
      if (logWithChanges) {
        expect(typeof logWithChanges.changes).toBe('object')
        expect(logWithChanges.changes).toHaveProperty('oldValue')
        expect(logWithChanges.changes).toHaveProperty('newValue')
      }
    })

    it('should enforce max limit of 100', async () => {
      const result = await getAuditLogs({ limit: 200, offset: 0 })
      expect(result.limit).toBeLessThanOrEqual(100)
    })

    it('should return paginated result with correct metadata', async () => {
      const result = await getAuditLogs({ limit: 10, offset: 0 })
      expect(result).toHaveProperty('logs')
      expect(result).toHaveProperty('total')
      expect(result).toHaveProperty('limit')
      expect(result).toHaveProperty('offset')
      expect(result.limit).toBe(10)
      expect(result.offset).toBe(0)
    })
  })
})
