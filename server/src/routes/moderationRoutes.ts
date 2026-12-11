import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  createMaintenanceRequest,
  listMaintenanceRequests,
  listMyNotifications,
  listReportQueue,
  markNotificationRead,
  moderatePostVisibility,
  updateMaintenanceStatus,
  updateReportStatus,
} from '../services/moderationService.js'

const router = Router()

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message } })
  }
  console.error('Moderation route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý kiểm duyệt & bảo trì' },
  })
}

function parseId(raw: string, field = 'id'): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n <= 0) throw new PostServiceError(400, 'INVALID_ID', `${field} không hợp lệ`)
  return n
}

// US-112: moderation queue (ADMIN)
router.get('/reports', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await listReportQueue(user, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    })
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.patch('/reports/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await updateReportStatus(user, parseId(req.params.id), req.body || {})
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-113: hide / restore a post (ADMIN, reason required)
router.post('/posts/:id/hide', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await moderatePostVisibility(user, parseId(req.params.id), 'HIDE', req.body?.reason)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/posts/:id/restore', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await moderatePostVisibility(user, parseId(req.params.id), 'RESTORE', req.body?.reason)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-114: author notifications
router.get('/notifications', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await listMyNotifications(user)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/notifications/:id/read', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await markNotificationRead(user, parseId(req.params.id))
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-115 & US-116: maintenance tickets
router.get('/maintenance', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const items = await listMaintenanceRequests(user, typeof req.query.status === 'string' ? req.query.status : undefined)
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/maintenance', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await createMaintenanceRequest(user, req.body || {})
    return res.status(201).json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.patch('/maintenance/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await updateMaintenanceStatus(user, parseId(req.params.id), req.body || {})
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
