import { NextFunction, Request, Response, Router } from 'express'
import jwt from 'jsonwebtoken'
import { Prisma, PrismaClient } from '@prisma/client'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import {
  createComment,
  createPost,
  deleteComment,
  geocodeSearch,
  getHcmcDistrictDiscovery,
  getPostDetail,
  getRelatedPosts,
  getSyncedRoomPhoto,
  listComments,
  listEligibleRoomsForPosting,
  listMyPosts,
  listPublicPosts,
  listSavedPosts,
  moderatePost,
  PostServiceError,
  publishPost,
  reportPost,
  toggleLike,
  toggleSave,
  updateComment,
  updatePost,
  updatePostStatus,
} from '../services/postService.js'
import { comparePostsTrueRent, estimatePostTrueRent } from '../services/trueRentService.js'
import {
  confirmPostAvailability,
  getPostTrustPassport,
  grantPostVerification,
  listAdminVerificationCandidates,
  revokePostVerification,
} from '../services/trustPassportService.js'
import { getPostSocialShareKit, renderPostOpenGraphHtml } from '../services/socialBridgeService.js'

const prisma = new PrismaClient()
const router = Router()

async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token =
      req.cookies?.tromate_token ||
      (req.headers.authorization?.replace('Bearer ', '') ?? null)
    const jwtSecret = process.env.JWT_SECRET
    if (!token || !jwtSecret) return next()

    const decoded = jwt.verify(token, jwtSecret) as {
      id: number
      email: string
      roles: string[]
      tokenVersion: number
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { tokenVersion: true, status: true },
    })

    if (user && user.tokenVersion === decoded.tokenVersion && user.status === 'ACTIVE') {
      const revoked = await prisma.session.findFirst({
        where: { userId: decoded.id, sessionToken: token, expiresAt: { lt: new Date() } },
        select: { id: true },
      })
      if (!revoked) {
        const authReq = req as AuthRequest
        authReq.user = {
          id: decoded.id,
          email: decoded.email,
          roles: decoded.roles,
          token,
        }
      }
    }
  } catch {
    // Public route: ignore invalid/expired token
  }
  next()
}

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_RECORD', message: 'Dữ liệu bài đăng bị trùng lặp' },
      })
    }
    if (err.code === 'P2000' || err.code === 'P2003') {
      return res.status(422).json({
        success: false,
        error: { code: 'UNPROCESSABLE_DATA', message: 'Dữ liệu vượt quá độ dài hoặc tham chiếu không hợp lệ' },
      })
    }
  }
  console.error('Post route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý bài đăng Marketplace' },
  })
}

function parsePositiveInt(val: string, field = 'id'): number {
  const n = Number(val)
  if (!Number.isInteger(n) || n <= 0) {
    throw new PostServiceError(400, 'INVALID_ID', `${field} không hợp lệ`)
  }
  return n
}

// US-086 & US-087: Public paginated & filterable feed
router.get('/', optionalAuth, async (req: Request, res: Response) => {
  try {
    const viewer = (req as AuthRequest).user
    const data = await listPublicPosts(
      {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        location: typeof req.query.location === 'string' ? req.query.location : undefined,
        region: typeof req.query.region === 'string' ? req.query.region : undefined,
        type: typeof req.query.type === 'string' ? req.query.type : undefined,
        roomType: typeof req.query.roomType === 'string' ? req.query.roomType : undefined,
        roomStatus: typeof req.query.roomStatus === 'string' ? req.query.roomStatus : undefined,
        minPrice: typeof req.query.minPrice === 'string' ? req.query.minPrice : undefined,
        maxPrice: typeof req.query.maxPrice === 'string' ? req.query.maxPrice : undefined,
        minArea: typeof req.query.minArea === 'string' ? req.query.minArea : undefined,
        maxArea: typeof req.query.maxArea === 'string' ? req.query.maxArea : undefined,
        amenities: typeof req.query.amenities === 'string' ? req.query.amenities : undefined,
        lat: typeof req.query.lat === 'string' ? req.query.lat : undefined,
        lng: typeof req.query.lng === 'string' ? req.query.lng : undefined,
        radiusKm: typeof req.query.radiusKm === 'string' ? req.query.radiusKm : undefined,
        sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
        verifiedOnly: typeof req.query.verifiedOnly === 'string' ? req.query.verifiedOnly : undefined,
        cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
        page: typeof req.query.page === 'string' ? req.query.page : undefined,
        limit: typeof req.query.limit === 'string' ? req.query.limit : undefined,
      },
      viewer?.id
    )
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// Live HCMC district & 2025–2026 ward discovery summary
router.get('/districts', async (_req: Request, res: Response) => {
  try {
    const data = await getHcmcDistrictDiscovery()
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-104: Address autocomplete with debounce/cache + fallback
router.get('/geocode', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : ''
    const data = await geocodeSearch(q)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// Serve room photos synced to public listings (or to authorized previewers)
router.get('/room-photos/:photoId', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.photoId, 'photoId')
    const viewer = (req as AuthRequest).user
    const photo = await getSyncedRoomPhoto(id, viewer)
    res.set('Cache-Control', photo.publiclyVisible ? 'public, max-age=60' : 'private, no-store')
    return res.type(photo.contentType).send(photo.content)
  } catch (err) {
    return handleError(res, err)
  }
})

// Authenticated: my authored posts (all statuses including DRAFT/HIDDEN/CLOSED)
router.get('/mine', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const status = typeof req.query.status === 'string' ? req.query.status : undefined
    const items = await listMyPosts(user, status)
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-089: Authenticated user's private saved posts
router.get('/saved', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const items = await listSavedPosts(user)
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// Eligible AVAILABLE & visible rooms for LANDLORD / CTV to attach to FOR_RENT post
router.get('/eligible-rooms', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const roleContext = typeof req.query.roleContext === 'string' ? req.query.roleContext : undefined
    const items = await listEligibleRoomsForPosting(user, roleContext)
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-121 & US-122: Admin workspace list of real listings for Trust Passport verification
router.get('/admin/verification-candidates', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await listAdminVerificationCandidates(user, {
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      filter: typeof req.query.filter === 'string' ? req.query.filter : undefined,
      page: typeof req.query.page === 'string' ? Number(req.query.page) : undefined,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
    })
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-125: Side-by-side TrueRent comparison for up to 3 rooms
router.get('/truerent/compare', optionalAuth, async (req: Request, res: Response) => {
  try {
    const viewer = (req as AuthRequest).user
    const ids = req.query.ids
    const data = await comparePostsTrueRent(
      ids,
      {
        electricKwh: typeof req.query.electricKwh === 'string' ? req.query.electricKwh : undefined,
        waterM3: typeof req.query.waterM3 === 'string' ? req.query.waterM3 : undefined,
        occupants: typeof req.query.occupants === 'string' ? req.query.occupants : undefined,
        assumedElectricRate: typeof req.query.assumedElectricRate === 'string' ? req.query.assumedElectricRate : undefined,
        assumedWaterRate: typeof req.query.assumedWaterRate === 'string' ? req.query.assumedWaterRate : undefined,
        assumedDeposit: typeof req.query.assumedDeposit === 'string' ? req.query.assumedDeposit : undefined,
      },
      viewer
    )
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/truerent/compare', optionalAuth, async (req: Request, res: Response) => {
  try {
    const viewer = (req as AuthRequest).user
    const body = req.body || {}
    const data = await comparePostsTrueRent(body.postIds ?? body.ids, body, viewer)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-081, US-082, US-083: Create post (DRAFT)
router.post('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const post = await createPost(user, req.body || {})
    return res.status(201).json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// Post detail (public if PUBLISHED & APPROVED; author/ADMIN otherwise)
router.get('/:id', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const viewer = (req as AuthRequest).user
    const post = await getPostDetail(id, viewer)
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// Related listings in the same area & similar monthly rent (±25%)
router.get('/:id/related', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const viewer = (req as AuthRequest).user
    const data = await getRelatedPosts(id, viewer?.id)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-123, US-124, US-127, US-129 & US-130: Public TrueRent cost breakdown, undisclosed terms & pre-deposit checklist
router.get('/:id/truerent', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const viewer = (req as AuthRequest).user
    const data = await estimatePostTrueRent(
      id,
      {
        electricKwh: typeof req.query.electricKwh === 'string' ? req.query.electricKwh : undefined,
        waterM3: typeof req.query.waterM3 === 'string' ? req.query.waterM3 : undefined,
        occupants: typeof req.query.occupants === 'string' ? req.query.occupants : undefined,
        assumedElectricRate: typeof req.query.assumedElectricRate === 'string' ? req.query.assumedElectricRate : undefined,
        assumedWaterRate: typeof req.query.assumedWaterRate === 'string' ? req.query.assumedWaterRate : undefined,
        assumedDeposit: typeof req.query.assumedDeposit === 'string' ? req.query.assumedDeposit : undefined,
      },
      viewer
    )
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/:id/truerent/estimate', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const viewer = (req as AuthRequest).user
    const data = await estimatePostTrueRent(id, req.body || {}, viewer)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-134, US-121, US-122, US-126, US-128: Trust Passport & Vacancy Evidence endpoints
router.get('/:id/trust-passport', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const viewer = (req as AuthRequest).user
    const data = await getPostTrustPassport(id, viewer)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/:id/verifications', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const data = await grantPostVerification(user, id, req.body || {})
    return res.status(201).json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/:id/verifications/:verificationId/revoke', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const verificationId = parsePositiveInt(req.params.verificationId, 'verificationId')
    const user = (req as AuthRequest).user!
    const data = await revokePostVerification(user, id, verificationId, req.body?.reason)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/:id/confirm-availability', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const data = await confirmPostAvailability(user, id, req.body?.note)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-131: Social Bridge — transparent Facebook/Zalo share kit & OpenGraph preview card
router.get('/:id/share-kit', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const viewer = (req as AuthRequest).user
    const originHint = typeof req.query.origin === 'string' ? req.query.origin : req.headers.origin
    const data = await getPostSocialShareKit(id, originHint, viewer)
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

router.get('/:id/og-card', async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const originHint = typeof req.query.origin === 'string' ? req.query.origin : undefined
    const html = await renderPostOpenGraphHtml(id, originHint)
    return res.type('text/html; charset=utf-8').send(html)
  } catch (err) {
    return handleError(res, err)
  }
})

// US-084: Update post (author only; preserves moderationStatus)
router.patch('/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const post = await updatePost(user, id, req.body || {})
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// Publish post (DRAFT/HIDDEN -> PUBLISHED)
router.post('/:id/publish', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const post = await publishPost(user, id)
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-085: Hide post
router.post('/:id/hide', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const post = await updatePostStatus(user, id, 'HIDDEN')
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-085: Close post
router.post('/:id/close', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const post = await updatePostStatus(user, id, 'CLOSED')
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-083: Admin moderation (APPROVED / REJECTED)
router.post('/:id/moderate', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const status = String(req.body?.moderationStatus || '').toUpperCase()
    if (status !== 'APPROVED' && status !== 'REJECTED') {
      throw new PostServiceError(400, 'INVALID_MODERATION_STATUS', 'moderationStatus phải là APPROVED hoặc REJECTED')
    }
    const post = await moderatePost(user, id, status)
    return res.json({ success: true, data: post })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-088: Toggle like
router.post('/:id/like', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const result = await toggleLike(user, id)
    return res.json({ success: true, data: result })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-089: Toggle save
router.post('/:id/save', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const result = await toggleSave(user, id)
    return res.json({ success: true, data: result })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-082: Report post
router.post('/:id/report', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const result = await reportPost(user, id, req.body || {})
    return res.status(201).json({ success: true, data: result })
  } catch (err) {
    return handleError(res, err)
  }
})

// US-090: Comments list, create, update, delete
router.get('/:id/comments', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const viewer = (req as AuthRequest).user
    const items = await listComments(id, viewer)
    return res.json({ success: true, data: { items } })
  } catch (err) {
    return handleError(res, err)
  }
})

router.post('/:id/comments', authMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id)
    const user = (req as AuthRequest).user!
    const comment = await createComment(user, id, req.body || {})
    return res.status(201).json({ success: true, data: comment })
  } catch (err) {
    return handleError(res, err)
  }
})

router.patch('/comments/:commentId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const commentId = parsePositiveInt(req.params.commentId, 'commentId')
    const user = (req as AuthRequest).user!
    const comment = await updateComment(user, commentId, req.body?.content)
    return res.json({ success: true, data: comment })
  } catch (err) {
    return handleError(res, err)
  }
})

router.delete('/comments/:commentId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const commentId = parsePositiveInt(req.params.commentId, 'commentId')
    const user = (req as AuthRequest).user!
    const result = await deleteComment(user, commentId)
    return res.json({ success: true, data: result })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
