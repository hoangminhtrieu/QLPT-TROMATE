import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  createSupportTicket,
  getAccountRoleSummary,
  listSupportTickets,
  updateSupportTicketByAdmin,
} from '../services/accountCenterService.js'

const router = Router()

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  console.error('Account Center route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý Trung tâm tài khoản' },
  })
}

// GET /api/v1/account/summary?role=LANDLORD|TENANT|SEEKER|COLLABORATOR|ADMIN
router.get('/summary', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const role = typeof req.query.role === 'string' ? req.query.role : undefined
    const data = await getAccountRoleSummary(user, role)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// GET /api/v1/account/support-tickets
router.get('/support-tickets', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const items = await listSupportTickets(user, {
      scope: typeof req.query.scope === 'string' ? req.query.scope : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
    })
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// POST /api/v1/account/support-tickets
router.post('/support-tickets', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const created = await createSupportTicket(user, req.body || {})
    return res.status(201).json({ success: true, data: created })
  } catch (err) {
    return handleError(res, err)
  }
})

// PATCH /api/v1/account/support-tickets/:id (ADMIN only)
router.patch('/support-tickets/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      throw new PostServiceError(400, 'INVALID_ID', 'Mã yêu cầu hỗ trợ không hợp lệ')
    }
    const updated = await updateSupportTicketByAdmin(user, id, req.body || {})
    return res.json({ success: true, data: updated })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
