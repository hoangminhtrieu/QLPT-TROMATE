import axios from 'axios'

export interface ReportQueueItem {
  id: number
  postId: number
  postTitle: string
  postStatus: string
  postModerationStatus: string
  reason: string
  detail: string | null
  severity: 'LOW' | 'MEDIUM' | 'HIGH'
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED'
  reporter: { id: number; fullName: string }
  moderatorId: number | null
  moderatedAt: string | null
  resolution: string | null
  createdAt: string
}

export interface NotificationItem {
  id: number
  type: string
  title: string
  body: string
  linkUrl: string | null
  postId: number | null
  readAt: string | null
  createdAt: string
}

export interface MaintenanceItem {
  id: number
  contractId: number
  roomId: number
  roomNumber: string
  houseName: string
  tenantId: number
  description: string
  photos: string[]
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
  handledBy: number | null
  resolutionNote: string | null
  resolvedAt: string | null
  createdAt: string
  isOwner?: boolean
}

export interface TenantContractOption {
  id: number
  status: string
  room: { roomNumber: string; house: { name: string } }
}

const base = '/api/v1/ops'

export async function fetchReportQueue(params: { status?: string; severity?: string; page?: number }) {
  const res = await axios.get<{ data: { items: ReportQueueItem[]; total: number; page: number; hasMore: boolean } }>(
    `${base}/reports`,
    { params }
  )
  return res.data.data
}

export async function updateReportApi(id: number, status: 'IN_REVIEW' | 'RESOLVED', resolution?: string) {
  const res = await axios.patch(`${base}/reports/${id}`, { status, resolution })
  return res.data.data
}

export async function moderatePostApi(postId: number, action: 'hide' | 'restore', reason: string) {
  const res = await axios.post(`${base}/posts/${postId}/${action}`, { reason })
  return res.data.data
}

export async function fetchNotificationsApi() {
  const res = await axios.get<{ data: { items: NotificationItem[]; unread: number } }>(`${base}/notifications`)
  return res.data.data
}

export async function markNotificationReadApi(id: number) {
  const res = await axios.post(`${base}/notifications/${id}/read`)
  return res.data.data
}

export async function fetchMaintenanceApi(status?: string) {
  const res = await axios.get<{ data: { items: MaintenanceItem[] } }>(`${base}/maintenance`, {
    params: status ? { status } : undefined,
  })
  return res.data.data.items
}

export async function createMaintenanceApi(payload: { contractId: number; description: string; photos?: string[] }) {
  const res = await axios.post(`${base}/maintenance`, payload)
  return res.data.data
}

export async function updateMaintenanceApi(id: number, status: string, note?: string) {
  const res = await axios.patch(`${base}/maintenance/${id}`, { status, note })
  return res.data.data
}

export async function fetchMyContractsApi() {
  const res = await axios.get<{ data: TenantContractOption[] }>('/api/v1/contracts/mine')
  return res.data.data
}
