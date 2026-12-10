import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  dismissPostUpdateWarning,
  oneClickPublishRoom,
  previewRoomListing,
  reopenSyncedPost,
} from '../services/syncService.js'

const router = Router()

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  console.error('Sync route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý đồng bộ tin đăng' },
  })
}

function parseId(raw: string, field = 'id'): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n <= 0) {
    throw new PostServiceError(400, 'INVALID_ID', `${field} không hợp lệ`)
  }
  return n
}

// US-091: Preview public listing generated from a room
router.get('/rooms/:roomId/preview', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const roomId = parseId(req.params.roomId, 'roomId')
    const data = await previewRoomListing(user, roomId)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-092, US-093 & US-040: 1-Click Publish from an AVAILABLE room
router.post('/rooms/:roomId/publish', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const roomId = parseId(req.params.roomId, 'roomId')
    const result = await oneClickPublishRoom(user, roomId, req.body || {})
    return res.status(result.action === 'CREATED' ? 201 : 200).json({ success: true, data: result })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-096: Reopen RENTED / HIDDEN / CLOSED listing when room is AVAILABLE again
router.post('/posts/:postId/reopen', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const postId = parseId(req.params.postId, 'postId')
    const post = await reopenSyncedPost(user, postId, req.body || {})
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-095: Dismiss needsUpdate alert without overwriting author edits
router.post('/posts/:postId/dismiss-update', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const postId = parseId(req.params.postId, 'postId')
    const post = await dismissPostUpdateWarning(user, postId)
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
