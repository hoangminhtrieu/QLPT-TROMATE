import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  acceptPartnership,
  createReferralLead,
  inviteCollaborator,
  listCollaboratorPool,
  listPartnerships,
  listReferralLeads,
  publishCollaboratorPost,
  revokePartnership,
  updateReferralLead,
} from '../services/partnershipService.js'

const router = Router()

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  console.error('Partnership route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý cộng tác viên & giới thiệu' },
  })
}

function parseId(raw: string, field = 'id'): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n <= 0) {
    throw new PostServiceError(400, 'INVALID_ID', `${field} không hợp lệ`)
  }
  return n
}

// US-097: List partnerships (landlord & CTV views, zero financial data)
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await listPartnerships(user)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-097: Landlord invites CTV to a house
router.post('/invite', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const houseId = parseId(String(req.body?.houseId || ''), 'houseId')
    const data = await inviteCollaborator(user, houseId, req.body?.email)
    return res.status(201).json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-097: CTV accepts invitation
router.post('/:id/accept', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = parseId(req.params.id)
    const data = await acceptPartnership(user, id)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-097: Landlord revokes partnership
router.post('/:id/revoke', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = parseId(req.params.id)
    const data = await revokePartnership(user, id)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-098: CTV room pool (ACTIVE partnerships only, public fields only)
router.get('/pool', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const items = await listCollaboratorPool(user)
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-099: CTV publishes referral post with unique refCode
router.post('/rooms/:roomId/post', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const roomId = parseId(req.params.roomId, 'roomId')
    const post = await publishCollaboratorPost(user, roomId, req.body || {})
    return res.status(201).json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-099 & US-100: Public/authenticated seeker submits referral lead
router.post('/leads', async (req: Request, res: Response) => {
  try {
    const lead = await createReferralLead(req.body || {})
    return res.status(201).json({ success: true, data: lead })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-100: Landlord & CTV referral lead history
router.get('/referrals', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const items = await listReferralLeads(user)
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-100: Landlord updates referral lead status / commission (never auto-PAID)
router.patch('/referrals/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const id = parseId(req.params.id)
    const lead = await updateReferralLead(user, id, req.body || {})
    return res.json({ success: true, data: lead })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
