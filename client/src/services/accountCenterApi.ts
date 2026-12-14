import axios from 'axios'

export type AccountRole = 'LANDLORD' | 'TENANT' | 'SEEKER' | 'COLLABORATOR' | 'ADMIN'

export const ROLE_META: Record<
  AccountRole,
  {
    label: string
    shortLabel: string
    badgeVariant: 'cyan' | 'success' | 'warning' | 'neutral' | 'error'
    tagline: string
  }
> = {
  LANDLORD: {
    label: 'Chủ trọ / Quản lý tài sản',
    shortLabel: 'Chủ trọ',
    badgeVariant: 'cyan',
    tagline: 'Quản lý khu trọ, phòng, hợp đồng, điện nước, hóa đơn VietQR & cộng tác viên.',
  },
  TENANT: {
    label: 'Khách thuê cư trú',
    shortLabel: 'Khách thuê',
    badgeVariant: 'success',
    tagline: 'Theo dõi hợp đồng hiệu lực, hóa đơn, điện nước, bảng thông báo & bảo trì.',
  },
  SEEKER: {
    label: 'Người tìm trọ',
    shortLabel: 'Người tìm trọ',
    badgeVariant: 'neutral',
    tagline: 'Tìm phòng minh bạch TrueRent, lưu tin, đặt lịch hẹn xem phòng & nhắn tin.',
  },
  COLLABORATOR: {
    label: 'Cộng tác viên (CTV)',
    shortLabel: 'Cộng tác viên',
    badgeVariant: 'warning',
    tagline: 'Đăng tin từ nguồn phòng được cấp phép, quản lý mã giới thiệu & hoa hồng.',
  },
  ADMIN: {
    label: 'Quản trị viên hệ thống',
    shortLabel: 'Quản trị viên',
    badgeVariant: 'error',
    tagline: 'Kiểm duyệt tin đăng, quản lý đa vai trò người dùng, nhật ký audit & hỗ trợ.',
  },
}

export function normalizeFrontendRoles(raw: unknown): AccountRole[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : []

  const set = new Set<AccountRole>()
  for (const r of arr) {
    const u = String(r || '').trim().toUpperCase()
    if (u === 'CTV' || u === 'COLLABORATOR') set.add('COLLABORATOR')
    else if (u === 'LANDLORD' || u === 'TENANT' || u === 'SEEKER' || u === 'ADMIN') {
      set.add(u)
    }
  }
  return Array.from(set)
}

export interface AccountSummaryResponse {
  account: {
    id: number
    email: string
    fullName: string
    phone: string | null
    avatarUrl: string | null
    authorizedRoles: AccountRole[]
    activeRole: AccountRole
    status: string
    createdAt: string
    activeSessionsCount: number
    unreadNotifications: number
    openSupportCount: number
  }
  metrics: Record<string, number>
  recentNotifications: Array<{
    id: number
    type: string
    title: string
    body: string
    linkUrl: string | null
    readAt: string | null
    createdAt: string
  }>
}

export interface UserSessionItem {
  id: string
  userId: number
  userAgent?: string
  ipAddress?: string
  deviceInfo?: string
  expiresAt: string
  createdAt: string
  isCurrent: boolean
}

export type SupportCategory = 'GENERAL' | 'ACCOUNT' | 'LISTING' | 'BILLING' | 'TECHNICAL'
export type SupportStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'

export interface SupportTicketItem {
  id: number
  userId: number
  roleContext: string
  category: SupportCategory
  subject: string
  message: string
  status: SupportStatus
  adminReply: string | null
  handledBy: number | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
  user?: {
    id: number
    fullName: string
    email: string
    roles: string
  }
}

export interface AdminUserItem {
  id: number
  email: string
  fullName: string
  phone: string | null
  avatarUrl: string | null
  roles: string[]
  status: string
  createdAt: string
}

export interface AuditLogItem {
  id: number
  userId: number | null
  action: string
  resource: string
  resourceId: number | null
  changes: unknown
  ipAddress: string | null
  userAgent: string | null
  createdAt: string
  user?: {
    id: number
    email: string
    fullName: string
  } | null
}

// 1. Account Role Summary
export async function fetchAccountSummaryApi(role?: AccountRole): Promise<AccountSummaryResponse> {
  const res = await axios.get<{ data: AccountSummaryResponse }>('/api/v1/account/summary', {
    params: role ? { role } : undefined,
  })
  return res.data.data
}

// 2. Profile, Password & Active Sessions
export async function updateProfileApi(payload: {
  fullName?: string
  avatarUrl?: string
  phone?: string | null
}) {
  const res = await axios.patch('/api/v1/auth/profile', payload)
  return res.data
}

export async function changePasswordApi(payload: {
  currentPassword: string
  newPassword: string
  revokeOtherSessions?: boolean
}) {
  const res = await axios.post('/api/v1/auth/change-password', payload)
  return res.data
}

export async function fetchSessionsApi(): Promise<UserSessionItem[]> {
  const res = await axios.get<{ data: UserSessionItem[] }>('/api/v1/auth/sessions')
  return res.data.data || []
}

export async function revokeSessionApi(sessionId: string) {
  const res = await axios.delete(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`)
  return res.data
}

export async function revokeAllSessionsApi() {
  const res = await axios.delete('/api/v1/auth/sessions')
  return res.data
}

// 3. Support Tickets
export async function fetchSupportTicketsApi(params?: {
  scope?: 'mine' | 'all'
  status?: string
  category?: string
}): Promise<SupportTicketItem[]> {
  const res = await axios.get<{ data: { items: SupportTicketItem[] } }>(
    '/api/v1/account/support-tickets',
    { params }
  )
  return res.data.data.items
}

export async function createSupportTicketApi(payload: {
  category: SupportCategory
  subject: string
  message: string
  roleContext?: string
}): Promise<SupportTicketItem> {
  const res = await axios.post<{ data: SupportTicketItem }>(
    '/api/v1/account/support-tickets',
    payload
  )
  return res.data.data
}

export async function adminReplySupportTicketApi(
  id: number,
  payload: { status: SupportStatus; adminReply?: string }
): Promise<SupportTicketItem> {
  const res = await axios.patch<{ data: SupportTicketItem }>(
    `/api/v1/account/support-tickets/${id}`,
    payload
  )
  return res.data.data
}

// 4. Admin Users & Audit Logs
export async function fetchAdminUsersApi(params?: {
  q?: string
  role?: string
  status?: string
  includeDemo?: boolean
  limit?: number
  offset?: number
}): Promise<{ users: AdminUserItem[]; total: number }> {
  const res = await axios.get<{ data: { users: AdminUserItem[]; total: number } }>(
    '/api/v1/users',
    { params }
  )
  return res.data.data
}

export async function updateAdminUserRolesApi(userId: number, roles: string[]) {
  const res = await axios.patch(`/api/v1/users/${userId}/roles`, { roles })
  return res.data
}

export async function updateAdminUserStatusApi(userId: number, status: 'ACTIVE' | 'SUSPENDED') {
  const res = await axios.patch(`/api/v1/users/${userId}/status`, { status })
  return res.data
}

export async function fetchAdminAuditLogsApi(params?: {
  action?: string
  resource?: string
  limit?: number
  offset?: number
}): Promise<{ logs: AuditLogItem[]; total: number }> {
  const res = await axios.get<{
    data: { logs: AuditLogItem[]; pagination?: { total?: number } }
  }>('/api/v1/audit-logs', { params })
  return {
    logs: res.data.data.logs || [],
    total: res.data.data.pagination?.total ?? (res.data.data.logs || []).length,
  }
}
