import { Request, Response, Router } from 'express'
import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { authMiddleware, AuthRequest, roleMiddleware } from '../middleware/authMiddleware.js'
import { updateUserRoles } from '../controllers/authController.js'
import { logAuditEvent } from '../services/auditService.js'

const router = Router()

/**
 * GET /api/v1/users — Admin directory of users & multi-role accounts (ADMIN only)
 */
router.get('/', authMiddleware, roleMiddleware(['ADMIN']), async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const role = typeof req.query.role === 'string' ? req.query.role.trim().toUpperCase() : ''
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : ''
    const includeDemo = req.query.includeDemo === 'true'
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '50'), 10) || 50, 1), 100)
    const offset = Math.max(parseInt(String(req.query.offset || '0'), 10) || 0, 0)

    const andFilters: Prisma.UserWhereInput[] = []
    if (!includeDemo) {
      andFilters.push({ NOT: { email: { endsWith: '@demo.tromate.local' } } })
    }
    if (q) {
      andFilters.push({
        OR: [
          { email: { contains: q } },
          { fullName: { contains: q } },
          { phone: { contains: q } },
        ],
      })
    }
    if (role) {
      andFilters.push({ roles: { contains: role } })
    }
    if (status === 'ACTIVE' || status === 'SUSPENDED') {
      andFilters.push({ status })
    }

    const where: Prisma.UserWhereInput = andFilters.length > 0 ? { AND: andFilters } : {}

    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { id: 'desc' },
        take: limit,
        skip: offset,
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          avatarUrl: true,
          roles: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.user.count({ where }),
    ])

    const users = rows.map((u) => ({
      ...u,
      roles: u.roles.split(',').map((r) => r.trim()).filter(Boolean),
    }))

    return res.json({
      success: true,
      data: { users, total, limit, offset },
    })
  } catch (err) {
    console.error('Admin users list error:', err)
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Không thể tải danh sách người dùng' },
    })
  }
})

// US-015: Assign multiple roles to an account (ADMIN only)
router.patch('/:id/roles', authMiddleware, roleMiddleware(['ADMIN']), updateUserRoles)

// Admin account status toggle (ACTIVE / SUSPENDED) with self-lock protection & audit log
router.patch('/:id/status', authMiddleware, roleMiddleware(['ADMIN']), async (req: Request, res: Response) => {
  try {
    const actor = (req as AuthRequest).user!
    const targetId = Number(req.params.id)
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Mã người dùng không hợp lệ' },
      })
    }
    if (targetId === actor.id) {
      return res.status(400).json({
        success: false,
        error: { code: 'CANNOT_CHANGE_SELF_STATUS', message: 'Không thể tự khóa tài khoản quản trị đang đăng nhập' },
      })
    }

    const nextStatus = String(req.body?.status || '').trim().toUpperCase()
    if (nextStatus !== 'ACTIVE' && nextStatus !== 'SUSPENDED') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATUS', message: 'Trạng thái phải là ACTIVE hoặc SUSPENDED' },
      })
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, status: true },
    })
    if (!target) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Không tìm thấy tài khoản' },
      })
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: {
        status: nextStatus,
        ...(nextStatus === 'SUSPENDED' ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: { id: true, email: true, fullName: true, roles: true, status: true },
    })

    await logAuditEvent({
      userId: actor.id,
      action: 'USER_STATUS_CHANGED',
      resource: 'user',
      resourceId: targetId,
      changes: { oldValue: target.status, newValue: nextStatus },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    })

    return res.json({
      success: true,
      data: {
        ...updated,
        roles: updated.roles.split(',').map((r) => r.trim()).filter(Boolean),
      },
    })
  } catch (err) {
    console.error('Update user status error:', err)
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Không thể cập nhật trạng thái tài khoản' },
    })
  }
})

export default router
