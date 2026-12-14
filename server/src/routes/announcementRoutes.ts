import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  createHouseAnnouncement,
  deleteHouseAnnouncement,
  listHouseAnnouncements,
  updateHouseAnnouncement,
} from '../services/announcementService.js'

const router = Router()

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  console.error('Announcement route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý bảng thông báo khu trọ' },
  })
}

// GET /api/v1/announcements — Lấy danh sách thông báo khu trọ (Chủ trọ & Khách thuê)
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const houseId = req.query.houseId ? Number(req.query.houseId) : undefined
    const items = await listHouseAnnouncements(user, {
      houseId: houseId && Number.isInteger(houseId) && houseId > 0 ? houseId : undefined,
      priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
    })
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// POST /api/v1/announcements — Chủ trọ đăng thông báo mới
router.post('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const created = await createHouseAnnouncement(user, req.body || {})
    return res.status(201).json({ success: true, data: created })
  } catch (err) {
    return handleError(res, err)
  }
})

// PATCH /api/v1/announcements/:id — Chủ trọ ghim/bỏ ghim hoặc sửa thông báo
router.patch('/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      throw new PostServiceError(400, 'INVALID_ID', 'Mã thông báo không hợp lệ')
    }
    const updated = await updateHouseAnnouncement(user, id, req.body || {})
    return res.json({ success: true, data: updated })
  } catch (err) {
    return handleError(res, err)
  }
})

// DELETE /api/v1/announcements/:id — Chủ trọ xóa thông báo
router.delete('/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      throw new PostServiceError(400, 'INVALID_ID', 'Mã thông báo không hợp lệ')
    }
    const data = await deleteHouseAnnouncement(user, id)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
