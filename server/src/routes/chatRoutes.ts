import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  blockUser,
  getConversationMessages,
  listInbox,
  markConversationRead,
  reportChatUser,
  sendMessage,
  startOrGetConversation,
  unblockUser,
} from '../services/chatService.js'
import { emitNewMessage, emitReadReceipt } from '../socket/chatSocket.js'
import { ipRateLimit } from '../middleware/rateLimitMiddleware.js'

const router = Router()

// Spam guard: per authenticated user (default 60 messages / minute)
const chatSendLimiter = ipRateLimit({
  name: 'chat-send',
  max: Number(process.env.CHAT_RATE_LIMIT_MAX ?? 60),
  windowMs: Number(process.env.CHAT_RATE_LIMIT_WINDOW_MS ?? 60_000),
  perUser: true,
})

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  console.error('Chat route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý hội thoại & tin nhắn' },
  })
}

function parseId(raw: string, field = 'id'): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n <= 0) {
    throw new PostServiceError(400, 'INVALID_ID', `${field} không hợp lệ`)
  }
  return n
}

// US-109: Paginated inbox with unread counts
router.get('/conversations', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const page = req.query.page ? Number(req.query.page) : 1
    const limit = req.query.limit ? Number(req.query.limit) : 20
    const data = await listInbox(user, page, limit)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-107: Start or get conversation attached to a post
router.post('/conversations', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const postId = parseId(String(req.body?.postId || ''), 'postId')
    const data = await startOrGetConversation(user, postId)
    return res.status(201).json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-107 & US-108: Get messages in conversation (members only)
router.get('/conversations/:id/messages', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = parseId(req.params.id)
    const limit = req.query.limit ? Number(req.query.limit) : 50
    const data = await getConversationMessages(user, id, limit)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-108: Send message via REST (also broadcasts over Socket.IO)
router.post('/conversations/:id/messages', authMiddleware, chatSendLimiter, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = parseId(req.params.id)
    const { message, recipientId } = await sendMessage(user, id, req.body?.content)
    emitNewMessage(id, recipientId, message)
    return res.status(201).json({ success: true, data: message })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-109: Mark conversation messages as read
router.post('/conversations/:id/read', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = parseId(req.params.id)
    const result = await markConversationRead(user, id)
    emitReadReceipt(id, user.id, result.readAt)
    return res.json({ success: true, data: result })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-110: Block user with reason
router.post('/block', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const blockedId = parseId(String(req.body?.blockedUserId || ''), 'blockedUserId')
    const data = await blockUser(user, blockedId, req.body?.reason)
    return res.status(201).json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.delete('/block/:blockedUserId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const blockedId = parseId(req.params.blockedUserId, 'blockedUserId')
    const data = await unblockUser(user, blockedId)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-110: Report spam/abuse in conversation
router.post('/conversations/:id/report', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = parseId(req.params.id)
    const data = await reportChatUser(user, id, req.body?.reason, req.body?.detail)
    return res.status(201).json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
