import { PrismaClient } from '@prisma/client'
import { DEMO_EMAIL_DOMAIN, isDemoModeEnabled } from '../utils/demoMode.js'
import { PostActor, PostServiceError, sanitizePlainText } from './postService.js'

const prisma = new PrismaClient()

async function isPairBlocked(userA: number, userB: number): Promise<boolean> {
  const found = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    },
    select: { id: true },
  })
  return Boolean(found)
}

async function assertConversationMember(actor: PostActor, conversationId: number) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      post: { select: { id: true, title: true, price: true, location: true, status: true, isDemo: true } },
    },
  })
  if (!conv) {
    throw new PostServiceError(404, 'CONVERSATION_NOT_FOUND', 'Không tìm thấy cuộc hội thoại')
  }
  if (conv.seekerId !== actor.id && conv.ownerId !== actor.id) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không phải thành viên của cuộc hội thoại này')
  }
  return conv
}

/**
 * US-107: Start or retrieve a conversation attached to a post.
 */
export async function startOrGetConversation(actor: PostActor, postId: number) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      title: true,
      status: true,
      price: true,
      location: true,
      isDemo: true,
      author: { select: { email: true } },
    },
  })
  if (
    !post ||
    (post.status !== 'PUBLISHED' && post.authorId !== actor.id) ||
    (post.isDemo && !isDemoModeEnabled())
  ) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng công khai để bắt đầu hội thoại')
  }
  if (post.isDemo && !post.author.email.toLowerCase().endsWith(DEMO_EMAIL_DOMAIN)) {
    throw new PostServiceError(400, 'DEMO_CHAT_ISOLATION', 'Tin đăng DEMO chỉ cho phép nhắn tin tới tài khoản mẫu cô lập')
  }
  if (post.authorId === actor.id) {
    throw new PostServiceError(400, 'CANNOT_CHAT_SELF', 'Bạn không thể tự tạo hội thoại với chính mình')
  }

  if (await isPairBlocked(actor.id, post.authorId)) {
    throw new PostServiceError(403, 'USER_BLOCKED', 'Không thể bắt đầu hội thoại do đã có thiết lập chặn giữa hai tài khoản')
  }

  const existing = await prisma.conversation.findUnique({
    where: {
      postId_seekerId_ownerId: {
        postId: post.id,
        seekerId: actor.id,
        ownerId: post.authorId,
      },
    },
  })

  const conv =
    existing ||
    (await prisma.conversation.create({
      data: {
        postId: post.id,
        seekerId: actor.id,
        ownerId: post.authorId,
      },
    }))

  const otherUser = await prisma.user.findUnique({
    where: { id: post.authorId },
    select: { id: true, fullName: true, avatarUrl: true },
  })

  return {
    id: conv.id,
    postId: conv.postId,
    seekerId: conv.seekerId,
    ownerId: conv.ownerId,
    lastMessageAt: conv.lastMessageAt,
    post: {
      id: post.id,
      title: post.title,
      price: post.price !== null ? Number(post.price) : null,
      location: post.location,
      isDemo: Boolean(post.isDemo),
    },
    isDemoConversation: Boolean(post.isDemo),
    otherUser,
    isBlocked: false,
  }
}

/**
 * US-109: Paginated inbox for the authenticated user with exact unread counts.
 * Never exposes conversations belonging to other users.
 */
export async function listInbox(actor: PostActor, page = 1, limit = 20) {
  const safePage = Number.isInteger(page) && page >= 1 ? page : 1
  const safeLimit = Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : 20

  const where = {
    OR: [{ seekerId: actor.id }, { ownerId: actor.id }],
  }

  const [total, conversations] = await Promise.all([
    prisma.conversation.count({ where }),
    prisma.conversation.findMany({
      where,
      orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
      include: {
        post: { select: { id: true, title: true, price: true, location: true, status: true, isDemo: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, senderId: true, content: true, readAt: true, createdAt: true },
        },
      },
    }),
  ])

  const otherUserIds = Array.from(
    new Set(conversations.map((c) => (c.seekerId === actor.id ? c.ownerId : c.seekerId)))
  )
  const convIds = conversations.map((c) => c.id)

  const [users, unreadGroups, blocks] = await Promise.all([
    otherUserIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: otherUserIds } },
          select: { id: true, fullName: true, avatarUrl: true },
        })
      : Promise.resolve([]),
    convIds.length > 0
      ? prisma.message.groupBy({
          by: ['conversationId'],
          where: {
            conversationId: { in: convIds },
            senderId: { not: actor.id },
            readAt: null,
          },
          _count: { id: true },
        })
      : Promise.resolve([]),
    otherUserIds.length > 0
      ? prisma.userBlock.findMany({
          where: {
            OR: [
              { blockerId: actor.id, blockedId: { in: otherUserIds } },
              { blockerId: { in: otherUserIds }, blockedId: actor.id },
            ],
          },
          select: { blockerId: true, blockedId: true },
        })
      : Promise.resolve([]),
  ])

  const userMap = new Map(users.map((u) => [u.id, u]))
  const unreadMap = new Map(unreadGroups.map((g) => [g.conversationId, g._count.id]))
  const blockedSet = new Set<number>()
  for (const b of blocks) {
    blockedSet.add(b.blockerId === actor.id ? b.blockedId : b.blockerId)
  }

  const totalUnread = await prisma.message.count({
    where: {
      conversation: where,
      senderId: { not: actor.id },
      readAt: null,
    },
  })

  const items = conversations.map((c) => {
    const otherId = c.seekerId === actor.id ? c.ownerId : c.seekerId
    return {
      id: c.id,
      postId: c.postId,
      seekerId: c.seekerId,
      ownerId: c.ownerId,
      lastMessageAt: c.lastMessageAt,
      post: {
        id: c.post.id,
        title: c.post.title,
        price: c.post.price !== null ? Number(c.post.price) : null,
        location: c.post.location,
        status: c.post.status,
        isDemo: Boolean(c.post.isDemo),
      },
      isDemoConversation: Boolean(c.post.isDemo),
      otherUser: userMap.get(otherId) || { id: otherId, fullName: `Người dùng #${otherId}`, avatarUrl: null },
      lastMessage: c.messages[0] || null,
      unreadCount: unreadMap.get(c.id) || 0,
      isBlocked: blockedSet.has(otherId),
    }
  })

  return {
    items,
    total,
    totalUnread,
    page: safePage,
    limit: safeLimit,
    hasMore: safePage * safeLimit < total,
  }
}

/**
 * US-107 & US-108: Fetch conversation message history (members only).
 */
export async function getConversationMessages(actor: PostActor, conversationId: number, limit = 50) {
  const conv = await assertConversationMember(actor, conversationId)
  const otherId = conv.seekerId === actor.id ? conv.ownerId : conv.seekerId
  const safeLimit = Number.isInteger(limit) && limit >= 1 && limit <= 100 ? limit : 50

  const [messages, otherUser, blocked] = await Promise.all([
    prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: safeLimit,
      select: { id: true, conversationId: true, senderId: true, content: true, readAt: true, createdAt: true },
    }),
    prisma.user.findUnique({
      where: { id: otherId },
      select: { id: true, fullName: true, avatarUrl: true },
    }),
    isPairBlocked(actor.id, otherId),
  ])

  return {
    conversation: {
      id: conv.id,
      postId: conv.postId,
      seekerId: conv.seekerId,
      ownerId: conv.ownerId,
      post: {
        id: conv.post.id,
        title: conv.post.title,
        price: conv.post.price !== null ? Number(conv.post.price) : null,
        location: conv.post.location,
        isDemo: Boolean(conv.post.isDemo),
      },
      isDemoConversation: Boolean(conv.post.isDemo),
      otherUser,
      isBlocked: blocked,
    },
    messages,
  }
}

/**
 * US-108 & US-110: Persist a new message to DB; rejects if non-member or blocked.
 */
export async function sendMessage(actor: PostActor, conversationId: number, contentInput: string) {
  const conv = await assertConversationMember(actor, conversationId)
  const otherId = conv.seekerId === actor.id ? conv.ownerId : conv.seekerId

  if (await isPairBlocked(actor.id, otherId)) {
    throw new PostServiceError(403, 'USER_BLOCKED', 'Không thể gửi tin nhắn vì tài khoản đã bị chặn')
  }

  const content = sanitizePlainText(String(contentInput || ''))
  if (content.length < 1 || content.length > 2000) {
    throw new PostServiceError(400, 'INVALID_MESSAGE', 'Nội dung tin nhắn phải từ 1 đến 2000 ký tự')
  }

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.message.create({
      data: {
        conversationId,
        senderId: actor.id,
        content,
      },
      select: { id: true, conversationId: true, senderId: true, content: true, readAt: true, createdAt: true },
    })
    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: created.createdAt },
    })
    return created
  })

  return { message, recipientId: otherId }
}

/**
 * US-109: Mark all incoming messages in a conversation as read.
 */
export async function markConversationRead(actor: PostActor, conversationId: number) {
  await assertConversationMember(actor, conversationId)
  const now = new Date()
  const updated = await prisma.message.updateMany({
    where: {
      conversationId,
      senderId: { not: actor.id },
      readAt: null,
    },
    data: { readAt: now },
  })
  return { conversationId, markedCount: updated.count, readAt: now }
}

/**
 * US-110: Block a user with a mandatory reason (prevents future messages).
 */
export async function blockUser(actor: PostActor, blockedId: number, reasonInput: string) {
  if (blockedId === actor.id) {
    throw new PostServiceError(400, 'CANNOT_BLOCK_SELF', 'Không thể tự chặn chính mình')
  }
  const reason = sanitizePlainText(String(reasonInput || ''))
  if (reason.length < 3 || reason.length > 255) {
    throw new PostServiceError(400, 'REASON_REQUIRED', 'Vui lòng nhập lý do chặn (3–255 ký tự)')
  }

  const target = await prisma.user.findUnique({ where: { id: blockedId }, select: { id: true } })
  if (!target) {
    throw new PostServiceError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng cần chặn')
  }

  const block = await prisma.userBlock.upsert({
    where: { blockerId_blockedId: { blockerId: actor.id, blockedId } },
    update: { reason },
    create: { blockerId: actor.id, blockedId, reason },
  })

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: 'USER_BLOCKED',
      resource: 'user_block',
      resourceId: block.id,
      changes: JSON.stringify({ blockedId, reason }),
    },
  })

  return block
}

export async function unblockUser(actor: PostActor, blockedId: number) {
  await prisma.userBlock.deleteMany({
    where: { blockerId: actor.id, blockedId },
  })
  return { unblocked: true, blockedId }
}

/**
 * US-110: Report spam/abuse in a conversation with mandatory reason.
 */
export async function reportChatUser(
  actor: PostActor,
  conversationId: number,
  reasonInput: string,
  detailInput?: string
) {
  const conv = await assertConversationMember(actor, conversationId)
  const reportedUserId = conv.seekerId === actor.id ? conv.ownerId : conv.seekerId

  const reason = sanitizePlainText(String(reasonInput || ''))
  if (reason.length < 3 || reason.length > 255) {
    throw new PostServiceError(400, 'REASON_REQUIRED', 'Vui lòng nhập lý do báo cáo (3–255 ký tự)')
  }
  const detail = detailInput ? sanitizePlainText(String(detailInput)).slice(0, 500) : null

  const report = await prisma.chatReport.create({
    data: {
      conversationId,
      reporterId: actor.id,
      reportedUserId,
      reason,
      detail,
      status: 'OPEN',
    },
  })

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: 'CHAT_USER_REPORTED',
      resource: 'chat_report',
      resourceId: report.id,
      changes: JSON.stringify({ conversationId, reportedUserId, reason }),
    },
  })

  return report
}
