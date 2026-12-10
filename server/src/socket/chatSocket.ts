import type { Server as HttpServer } from 'node:http'
import jwt from 'jsonwebtoken'
import { Server as SocketIOServer, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'
import { PostActor } from '../services/postService.js'
import { getConversationMessages, markConversationRead, sendMessage } from '../services/chatService.js'

const prisma = new PrismaClient()
let ioInstance: SocketIOServer | null = null

interface AuthedSocket extends Socket {
  data: {
    user?: PostActor
  }
}

function parseCookieToken(cookieHeader?: string): string | null {
  if (!cookieHeader) return null
  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=')
    if (k === 'tromate_token') return decodeURIComponent(rest.join('='))
  }
  return null
}

/**
 * US-108: Authenticated Socket.IO server for realtime room-based chat.
 */
export function attachChatSocket(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true,
    },
    path: '/socket.io',
  })

  io.use(async (socket: AuthedSocket, next) => {
    try {
      const token =
        (typeof socket.handshake.auth?.token === 'string' && socket.handshake.auth.token) ||
        parseCookieToken(socket.handshake.headers.cookie) ||
        (socket.handshake.headers.authorization?.replace('Bearer ', '') ?? null)

      const jwtSecret = process.env.JWT_SECRET
      if (!token || !jwtSecret) {
        return next(new Error('UNAUTHORIZED'))
      }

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

      if (!user || user.tokenVersion !== decoded.tokenVersion || user.status !== 'ACTIVE') {
        return next(new Error('UNAUTHORIZED'))
      }

      socket.data.user = { id: decoded.id, roles: decoded.roles }
      return next()
    } catch {
      return next(new Error('UNAUTHORIZED'))
    }
  })

  io.on('connection', (socket: AuthedSocket) => {
    const actor = socket.data.user
    if (!actor) {
      socket.disconnect()
      return
    }

    // Personal room for inbox updates
    void socket.join(`user:${actor.id}`)

    socket.on('conversation:join', async (conversationId: number, ack?: (res: unknown) => void) => {
      try {
        const id = Number(conversationId)
        await getConversationMessages(actor, id, 1)
        await socket.join(`conv:${id}`)
        ack?.({ ok: true, conversationId: id })
      } catch (err: any) {
        ack?.({ ok: false, error: err?.message || 'FORBIDDEN' })
      }
    })

    socket.on(
      'message:send',
      async (payload: { conversationId: number; content: string }, ack?: (res: unknown) => void) => {
        try {
          const id = Number(payload?.conversationId)
          const { message, recipientId } = await sendMessage(actor, id, payload?.content)
          emitNewMessage(id, recipientId, message)
          ack?.({ ok: true, data: message })
        } catch (err: any) {
          ack?.({ ok: false, code: err?.code || 'ERROR', error: err?.message || 'Không thể gửi tin nhắn' })
        }
      }
    )

    socket.on('conversation:read', async (conversationId: number, ack?: (res: unknown) => void) => {
      try {
        const id = Number(conversationId)
        const result = await markConversationRead(actor, id)
        emitReadReceipt(id, actor.id, result.readAt)
        ack?.({ ok: true, data: result })
      } catch (err: any) {
        ack?.({ ok: false, error: err?.message || 'ERROR' })
      }
    })
  })

  ioInstance = io
  return io
}

export function emitNewMessage(conversationId: number, recipientId: number, message: unknown) {
  if (!ioInstance) return
  ioInstance.to(`conv:${conversationId}`).emit('message:new', message)
  ioInstance.to(`user:${recipientId}`).emit('inbox:update', { conversationId, message })
}

export function emitReadReceipt(conversationId: number, readerId: number, readAt: Date) {
  if (!ioInstance) return
  ioInstance.to(`conv:${conversationId}`).emit('conversation:read', { conversationId, readerId, readAt })
}
