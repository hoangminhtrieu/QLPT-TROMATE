import express, { Request, Response, NextFunction } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { parseTrustProxy } from './utils/trustProxy.js'
import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'
import cookieParser from 'cookie-parser'
import { createServer } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import authRoutes from './routes/authRoutes.js'
import userRoutes from './routes/userRoutes.js'
import collaboratorRoutes from './routes/collaboratorRoutes.js'
import auditRoutes from './routes/auditRoutes.js'
import ownerHouseRoutes from './routes/ownerHouseRoutes.js'
import contractRoutes from './routes/contractRoutes.js'
import utilityRoutes from './routes/utilityRoutes.js'
import invoiceRoutes from './routes/invoiceRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import postRoutes from './routes/postRoutes.js'
import syncRoutes from './routes/syncRoutes.js'
import partnershipRoutes from './routes/partnershipRoutes.js'
import chatRoutes from './routes/chatRoutes.js'
import moderationRoutes from './routes/moderationRoutes.js'
import listingImportRoutes from './routes/listingImportRoutes.js'
import appointmentRoutes from './routes/appointmentRoutes.js'
import announcementRoutes from './routes/announcementRoutes.js'
import accountCenterRoutes from './routes/accountCenterRoutes.js'
import { attachChatSocket } from './socket/chatSocket.js'

// Load environment variables
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) })
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const app = express()

// Rate limiters key on req.ip. Behind a reverse proxy set TRUST_PROXY (hop count or proxy CIDR list); never 'true'.
const trustProxy = parseTrustProxy(process.env.TRUST_PROXY)
if (trustProxy !== false) app.set('trust proxy', trustProxy)
else if (process.env.NODE_ENV === 'production') console.warn('[security] TRUST_PROXY not set: if running behind a reverse proxy all clients share one IP for rate limiting')
export const prisma = new PrismaClient()
const PORT = process.env.PORT || 3001

// Middleware
app.use(helmet())
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}))
app.use(express.json({ limit: '16mb' }))
app.use(express.urlencoded({ extended: true, limit: '16mb' }))
app.use(cookieParser())

// Health check endpoint
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    // Test database connection
    await prisma.$queryRaw`SELECT 1`

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: 'connected'
    })
  } catch (error) {
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      error: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Auth routes
app.use('/api/v1/auth', authRoutes)

// User routes (US-015: role management)
app.use('/api/v1/users', userRoutes)

// Collaborator routes (US-017: CTV house access)
app.use('/api/v1/collaborator', collaboratorRoutes)

// Audit routes (US-020: Audit trail)
app.use('/api/v1/audit-logs', auditRoutes)

// US-021 with the owner list needed by the creation flow.
app.use('/api/v1/houses', ownerHouseRoutes)
app.use('/api/v1/contracts', contractRoutes)
app.use('/api/v1/utilities', utilityRoutes)
app.use('/api/v1/invoices', invoiceRoutes)
app.use('/api/v1/payments', paymentRoutes)
app.use('/api/v1/posts', postRoutes)
app.use('/api/v1/sync', syncRoutes)
app.use('/api/v1/partnerships', partnershipRoutes)
app.use('/api/v1/chat', chatRoutes)
app.use('/api/v1/ops/listing-imports', listingImportRoutes)
app.use('/api/v1/ops', moderationRoutes)
app.use('/api/v1/appointments', appointmentRoutes)
app.use('/api/v1/announcements', announcementRoutes)
app.use('/api/v1/account', accountCenterRoutes)

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint not found'
    }
  })
})

// Error handler
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Dung lượng ảnh hoặc dữ liệu gửi lên vượt quá giới hạn tối đa (16MB). Vui lòng giảm số lượng hoặc kích thước ảnh.'
      }
    })
  }
  console.error('Error:', err)
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message
    }
  })
})

// Start server (only if this is the main module, not when imported for testing)
async function startServer() {
  try {
    // Test database connection
    await prisma.$connect()
    console.log('✅ Database connected')

    const httpServer = createServer(app)
    attachChatSocket(httpServer)
    httpServer.listen(PORT, () => {
      console.log(`✅ Server running on http://localhost:${PORT}`)
      console.log(`✅ Environment: ${process.env.NODE_ENV || 'development'}`)
    })
  } catch (error) {
    console.error('❌ Failed to start server:', error)
    process.exit(1)
  }
}

// Only start server if this file is run directly (not imported)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void startServer()
}

export default app
