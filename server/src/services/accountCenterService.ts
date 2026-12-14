import { prisma } from '../index.js'
import { createNotification } from './moderationService.js'
import { PostActor, PostServiceError, sanitizePlainText } from './postService.js'

export const ACCOUNT_ROLES = ['LANDLORD', 'TENANT', 'SEEKER', 'COLLABORATOR', 'ADMIN'] as const
export type AccountRole = (typeof ACCOUNT_ROLES)[number]

export const SUPPORT_CATEGORIES = ['GENERAL', 'ACCOUNT', 'LISTING', 'BILLING', 'TECHNICAL'] as const
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]

export const SUPPORT_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const
export type SupportStatus = (typeof SUPPORT_STATUSES)[number]

export function normalizeUserRoles(raw: string[] | string | undefined): AccountRole[] {
  const tokens = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : []

  const set = new Set<AccountRole>()
  for (const t of tokens) {
    const upper = String(t || '').trim().toUpperCase()
    if (upper === 'CTV' || upper === 'COLLABORATOR') {
      set.add('COLLABORATOR')
    } else if ((ACCOUNT_ROLES as readonly string[]).includes(upper)) {
      set.add(upper as AccountRole)
    }
  }
  return Array.from(set)
}

/**
 * Unified Account Center Dashboard Summary
 * - Strictly verifies requested role context against the authenticated user's database roles (403 if unauthorized)
 * - Aggregates 100% real MySQL counts with zero fabricated numbers
 */
export async function getAccountRoleSummary(actor: PostActor, requestedRole?: string) {
  const dbUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      avatarUrl: true,
      roles: true,
      status: true,
      createdAt: true,
    },
  })
  if (!dbUser || dbUser.status !== 'ACTIVE') {
    throw new PostServiceError(401, 'UNAUTHORIZED', 'Tài khoản không hợp lệ hoặc đã bị tạm ngưng')
  }

  const authorizedRoles = normalizeUserRoles(dbUser.roles)
  if (authorizedRoles.length === 0) {
    authorizedRoles.push('SEEKER')
  }

  let activeRole: AccountRole = authorizedRoles[0]
  if (requestedRole && requestedRole.trim()) {
    const normReq = requestedRole.trim().toUpperCase() === 'CTV'
      ? 'COLLABORATOR'
      : requestedRole.trim().toUpperCase()
    if (!authorizedRoles.includes(normReq as AccountRole)) {
      throw new PostServiceError(
        403,
        'ROLE_CONTEXT_FORBIDDEN',
        `Tài khoản của bạn không được cấp quyền sử dụng vai trò ${normReq}`
      )
    }
    activeRole = normReq as AccountRole
  }

  const now = new Date()
  const [unreadNotifications, recentNotifications, activeSessionsCount, openSupportCount] = await Promise.all([
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
    prisma.notification.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.session.count({ where: { userId: actor.id, expiresAt: { gte: now } } }),
    prisma.supportTicket.count({ where: { userId: actor.id, status: { not: 'RESOLVED' } } }),
  ])

  let metrics: Record<string, number> = {}

  if (activeRole === 'LANDLORD') {
    const houses = await prisma.house.findMany({
      where: { ownerId: actor.id, status: 'ACTIVE', isDemo: false },
      select: { id: true },
    })
    const houseIds = houses.map((h) => h.id)

    const [
      roomsByStatus,
      activeContracts,
      publishedPosts,
      draftPosts,
      pendingAppointments,
      openMaintenance,
      issuedInvoices,
      pendingPayments,
    ] = await Promise.all([
      houseIds.length
        ? prisma.room.groupBy({
            by: ['status'],
            where: { houseId: { in: houseIds } },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      prisma.contract.count({ where: { landlordId: actor.id, status: 'ACTIVE' } }),
      prisma.post.count({ where: { authorId: actor.id, status: 'PUBLISHED', isDemo: false } }),
      prisma.post.count({ where: { authorId: actor.id, status: 'DRAFT', isDemo: false } }),
      prisma.viewingAppointment.count({ where: { ownerId: actor.id, status: 'PENDING' } }),
      houseIds.length
        ? prisma.maintenanceRequest.count({
            where: {
              status: { in: ['OPEN', 'IN_PROGRESS'] },
              contract: { landlordId: actor.id },
            },
          })
        : Promise.resolve(0),
      prisma.invoice.findMany({
        where: {
          contract: { landlordId: actor.id },
          status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] },
        },
        select: { totalAmount: true, paidAmount: true },
      }),
      prisma.payment.count({
        where: {
          status: 'PENDING_VERIFICATION',
          invoice: { contract: { landlordId: actor.id } },
        },
      }),
    ])

    let roomsTotal = 0
    let roomsAvailable = 0
    let roomsOccupied = 0
    let roomsMaintenance = 0
    for (const g of roomsByStatus) {
      roomsTotal += g._count._all
      if (g.status === 'AVAILABLE') roomsAvailable += g._count._all
      else if (g.status === 'OCCUPIED') roomsOccupied += g._count._all
      else if (g.status === 'MAINTENANCE') roomsMaintenance += g._count._all
    }

    let totalBilled = 0
    let totalPaid = 0
    for (const inv of issuedInvoices) {
      totalBilled += Number(inv.totalAmount || 0)
      totalPaid += Number(inv.paidAmount || 0)
    }

    metrics = {
      housesCount: houseIds.length,
      roomsTotal,
      roomsAvailable,
      roomsOccupied,
      roomsMaintenance,
      activeContracts,
      publishedPosts,
      draftPosts,
      pendingAppointments,
      openMaintenance,
      pendingPayments,
      totalBilled,
      totalPaid,
      totalUnpaid: Math.max(0, totalBilled - totalPaid),
    }
  } else if (activeRole === 'TENANT') {
    const activeContractsList = await prisma.contract.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ tenantId: actor.id }, { occupants: { some: { tenantId: actor.id } } }],
      },
      select: { id: true, room: { select: { houseId: true } } },
    })
    const contractIds = activeContractsList.map((c) => c.id)
    const houseIds = Array.from(new Set(activeContractsList.map((c) => c.room.houseId)))

    const [invoices, pendingPayments, openMaintenance, houseAnnouncements, savedPosts] = await Promise.all([
      contractIds.length
        ? prisma.invoice.findMany({
            where: {
              contractId: { in: contractIds },
              status: { in: ['ISSUED', 'PARTIALLY_PAID', 'PAID'] },
            },
            select: { totalAmount: true, paidAmount: true, status: true },
          })
        : Promise.resolve([]),
      contractIds.length
        ? prisma.payment.count({
            where: { status: 'PENDING_VERIFICATION', invoice: { contractId: { in: contractIds } } },
          })
        : Promise.resolve(0),
      prisma.maintenanceRequest.count({
        where: { tenantId: actor.id, status: { in: ['OPEN', 'IN_PROGRESS'] } },
      }),
      houseIds.length
        ? prisma.houseAnnouncement.count({ where: { houseId: { in: houseIds } } })
        : Promise.resolve(0),
      prisma.savedPost.count({ where: { userId: actor.id } }),
    ])

    let unpaidInvoicesCount = 0
    let unpaidAmount = 0
    for (const inv of invoices) {
      const rem = Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0))
      if (rem > 0) {
        unpaidInvoicesCount += 1
        unpaidAmount += rem
      }
    }

    metrics = {
      activeContracts: contractIds.length,
      unpaidInvoicesCount,
      unpaidAmount,
      pendingPayments,
      openMaintenance,
      houseAnnouncements,
      savedPosts,
    }
  } else if (activeRole === 'SEEKER') {
    const [savedPosts, pendingAppointments, confirmedAppointments, conversationsCount, communityPosts] =
      await Promise.all([
        prisma.savedPost.count({ where: { userId: actor.id } }),
        prisma.viewingAppointment.count({ where: { seekerId: actor.id, status: 'PENDING' } }),
        prisma.viewingAppointment.count({ where: { seekerId: actor.id, status: 'CONFIRMED' } }),
        prisma.conversation.count({
          where: { OR: [{ seekerId: actor.id }, { ownerId: actor.id }] },
        }),
        prisma.post.count({
          where: { authorId: actor.id, type: { in: ['ROOMMATE', 'REVIEW'] } },
        }),
      ])

    metrics = {
      savedPosts,
      pendingAppointments,
      confirmedAppointments,
      conversationsCount,
      communityPosts,
    }
  } else if (activeRole === 'COLLABORATOR') {
    const partnerships = await prisma.houseCollaborator.findMany({
      where: { userId: actor.id },
      select: { houseId: true, status: true },
    })
    const activeHouseIds = partnerships.filter((p) => p.status === 'ACTIVE').map((p) => p.houseId)
    const invitedCount = partnerships.filter((p) => p.status === 'INVITED').length

    const [availablePoolRooms, myPostsCount, leads] = await Promise.all([
      activeHouseIds.length
        ? prisma.room.count({
            where: {
              houseId: { in: activeHouseIds },
              status: 'AVAILABLE',
              isHidden: false,
            },
          })
        : Promise.resolve(0),
      prisma.post.count({ where: { authorId: actor.id, status: 'PUBLISHED' } }),
      prisma.referralLead.findMany({
        where: { ctvId: actor.id },
        select: { status: true, commissionAmount: true, commissionStatus: true },
      }),
    ])

    let convertedLeads = 0
    let unpaidCommission = 0
    let paidCommission = 0
    for (const l of leads) {
      if (l.status === 'CONVERTED') convertedLeads += 1
      const amt = Number(l.commissionAmount || 0)
      if (l.commissionStatus === 'PAID') paidCommission += amt
      else unpaidCommission += amt
    }

    metrics = {
      activePartnerships: activeHouseIds.length,
      invitedPartnerships: invitedCount,
      availablePoolRooms,
      publishedReferralPosts: myPostsCount,
      totalLeads: leads.length,
      convertedLeads,
      unpaidCommission,
      paidCommission,
    }
  } else if (activeRole === 'ADMIN') {
    const [
      realUsersCount,
      openModerationReports,
      pendingListingImports,
      openSupportTickets,
      publishedPostsCount,
      auditEventsCount,
    ] = await Promise.all([
      prisma.user.count({ where: { NOT: { email: { endsWith: '@demo.tromate.local' } } } }),
      prisma.postReport.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
      prisma.listingImport.count({
        where: { importStatus: { in: ['DISCOVERED', 'PENDING_PERMISSION', 'PENDING_VERIFICATION'] } },
      }),
      prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      prisma.post.count({ where: { status: 'PUBLISHED', isDemo: false } }),
      prisma.auditLog.count(),
    ])

    metrics = {
      realUsersCount,
      openModerationReports,
      pendingListingImports,
      openSupportTickets,
      publishedPostsCount,
      auditEventsCount,
    }
  }

  return {
    account: {
      id: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.fullName,
      phone: dbUser.phone,
      avatarUrl: dbUser.avatarUrl,
      authorizedRoles,
      activeRole,
      status: dbUser.status,
      createdAt: dbUser.createdAt,
      activeSessionsCount,
      unreadNotifications,
      openSupportCount,
    },
    metrics,
    recentNotifications,
  }
}

/**
 * Support Tickets — List tickets (own tickets for normal roles; all tickets when ADMIN requests scope=all)
 */
export async function listSupportTickets(
  actor: PostActor,
  query: { scope?: string; status?: string; category?: string }
) {
  const roles = normalizeUserRoles(actor.roles)
  const isAdmin = roles.includes('ADMIN')
  const viewAll = isAdmin && query.scope === 'all'

  const statusFilter =
    query.status && (SUPPORT_STATUSES as readonly string[]).includes(query.status.toUpperCase())
      ? query.status.toUpperCase()
      : undefined
  const categoryFilter =
    query.category && (SUPPORT_CATEGORIES as readonly string[]).includes(query.category.toUpperCase())
      ? query.category.toUpperCase()
      : undefined

  if (query.scope === 'all' && !isAdmin) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Quản trị viên mới được xem toàn bộ yêu cầu hỗ trợ')
  }

  const items = await prisma.supportTicket.findMany({
    where: {
      ...(viewAll ? {} : { userId: actor.id }),
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(categoryFilter ? { category: categoryFilter } : {}),
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    take: 100,
    include: {
      user: { select: { id: true, fullName: true, email: true, roles: true } },
    },
  })

  return items
}

/**
 * Create a new Support Ticket from Account Center
 */
export async function createSupportTicket(
  actor: PostActor,
  input: {
    category?: string
    subject?: string
    message?: string
    roleContext?: string
  }
) {
  const authorizedRoles = normalizeUserRoles(actor.roles)
  const rawCategory = String(input.category || 'GENERAL').trim().toUpperCase() as SupportCategory
  const category: SupportCategory = SUPPORT_CATEGORIES.includes(rawCategory) ? rawCategory : 'GENERAL'

  const rawRole = String(input.roleContext || '').trim().toUpperCase()
  const normRole = rawRole === 'CTV' ? 'COLLABORATOR' : rawRole
  const roleContext = authorizedRoles.includes(normRole as AccountRole)
    ? normRole
    : authorizedRoles[0] || 'SEEKER'

  const subject = sanitizePlainText(String(input.subject || ''))
  if (subject.length < 5 || subject.length > 180) {
    throw new PostServiceError(400, 'INVALID_SUBJECT', 'Tiêu đề yêu cầu hỗ trợ phải từ 5 đến 180 ký tự')
  }

  const message = sanitizePlainText(String(input.message || ''))
  if (message.length < 10 || message.length > 2000) {
    throw new PostServiceError(400, 'INVALID_MESSAGE', 'Nội dung yêu cầu hỗ trợ phải từ 10 đến 2000 ký tự')
  }

  const created = await prisma.supportTicket.create({
    data: {
      userId: actor.id,
      roleContext,
      category,
      subject,
      message,
      status: 'OPEN',
    },
    include: {
      user: { select: { id: true, fullName: true, email: true, roles: true } },
    },
  })

  return created
}

/**
 * Admin replies to or updates Support Ticket status
 */
export async function updateSupportTicketByAdmin(
  actor: PostActor,
  ticketId: number,
  input: { status?: string; adminReply?: string }
) {
  const roles = normalizeUserRoles(actor.roles)
  if (!roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Quản trị viên mới có quyền xử lý yêu cầu hỗ trợ')
  }

  const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } })
  if (!existing) {
    throw new PostServiceError(404, 'TICKET_NOT_FOUND', 'Không tìm thấy yêu cầu hỗ trợ')
  }

  const nextStatus = input.status
    ? (String(input.status).trim().toUpperCase() as SupportStatus)
    : (existing.status as SupportStatus)
  if (!SUPPORT_STATUSES.includes(nextStatus)) {
    throw new PostServiceError(400, 'INVALID_STATUS', 'Trạng thái xử lý không hợp lệ')
  }

  const adminReply =
    input.adminReply !== undefined
      ? sanitizePlainText(String(input.adminReply)).slice(0, 1000) || null
      : existing.adminReply

  const updated = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      status: nextStatus,
      adminReply,
      handledBy: actor.id,
      resolvedAt: nextStatus === 'RESOLVED' ? new Date() : null,
    },
    include: {
      user: { select: { id: true, fullName: true, email: true, roles: true } },
    },
  })

  await createNotification(existing.userId, {
    type: 'SUPPORT_TICKET_UPDATED',
    title:
      nextStatus === 'RESOLVED'
        ? `Yêu cầu hỗ trợ #${existing.id} đã được giải quyết`
        : `Yêu cầu hỗ trợ #${existing.id} đang được xử lý`,
    body: adminReply
      ? `Phản hồi hỗ trợ: ${adminReply}`
      : `Trạng thái yêu cầu "${existing.subject}" đã cập nhật sang ${nextStatus}.`,
    linkUrl: '/account/support',
  }).catch(() => {})

  return updated
}
