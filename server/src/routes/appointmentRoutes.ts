import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  createViewingAppointment,
  listMyAppointments,
  updateAppointmentStatus,
} from '../services/appointmentService.js'

const router = Router()

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  console.error('Appointment route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý lịch hẹn xem phòng' },
  })
}

// GET /api/v1/appointments — Xem danh sách lịch hẹn của tôi
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const viewParam = typeof req.query.view === 'string' ? req.query.view : 'all'
    const view = viewParam === 'incoming' || viewParam === 'outgoing' ? viewParam : 'all'
    const items = await listMyAppointments(user, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      view,
    })
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// POST /api/v1/appointments — Người tìm trọ tạo lịch hẹn mới
router.post('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const created = await createViewingAppointment(user, req.body || {})
    return res.status(201).json({ success: true, data: created })
  } catch (err) {
    return handleError(res, err)
  }
})

// PATCH /api/v1/appointments/:id/status — Chủ tin Duyệt/Từ chối hoặc Người đặt Hủy lịch
router.patch('/:id/status', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      throw new PostServiceError(400, 'INVALID_ID', 'Mã lịch hẹn không hợp lệ')
    }
    const updated = await updateAppointmentStatus(user, id, req.body || {})
    return res.json({ success: true, data: updated })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
