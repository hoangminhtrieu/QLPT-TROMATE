import { Request, Response, Router } from 'express'
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware.js'
import { PostServiceError } from '../services/postService.js'
import {
  ingestDiscoveredListings,
  listListingImports,
  runOpenStreetMapHcmcDiscovery,
  transitionListingImport,
} from '../services/listingImportService.js'

const router = Router()

function handleError(res: Response, err: unknown) {
  if (err instanceof PostServiceError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message },
    })
  }
  console.error('Listing import route error:', err)
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi xử lý hệ thống thu thập & kiểm duyệt nguồn tin' },
  })
}

function parseId(raw: string): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n <= 0) {
    throw new PostServiceError(400, 'INVALID_ID', 'Mã bản ghi không hợp lệ')
  }
  return n
}

// GET /api/v1/ops/listing-imports — ADMIN list + summary + audited sources matrix
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await listListingImports(user, {
      importStatus: typeof req.query.importStatus === 'string' ? req.query.importStatus : undefined,
      reusePermission: typeof req.query.reusePermission === 'string' ? req.query.reusePermission : undefined,
      verificationStatus: typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus : undefined,
      sourceName: typeof req.query.sourceName === 'string' ? req.query.sourceName : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    })
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// POST /api/v1/ops/listing-imports/discover-osm — ADMIN small-batch OpenStreetMap Overpass (ODbL) discovery
router.post('/discover-osm', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await runOpenStreetMapHcmcDiscovery(user, {
      limit: req.body?.limit ? Number(req.body.limit) : 6,
      areaFilter: typeof req.body?.areaFilter === 'string' ? req.body.areaFilter : undefined,
    })
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// POST /api/v1/ops/listing-imports — ADMIN register reference URL or consented partner feed items (<= 20)
router.post('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const items = Array.isArray(req.body?.items) ? req.body.items : req.body ? [req.body] : []
    const data = await ingestDiscoveredListings(user, items)
    return res.status(201).json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

// PATCH /api/v1/ops/listing-imports/:id/transition — ADMIN strict workflow transition
router.patch('/:id/transition', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = (req as AuthRequest).user!
    const data = await transitionListingImport(user, parseId(req.params.id), req.body || {})
    return res.json({ success: true, data })
  } catch (err) {
    return handleError(res, err)
  }
})

export default router
