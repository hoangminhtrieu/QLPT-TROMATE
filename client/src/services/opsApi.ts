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

export type ImportStatus =
  | 'DISCOVERED'
  | 'PENDING_PERMISSION'
  | 'PENDING_VERIFICATION'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'

export type ReusePermission =
  | 'UNKNOWN'
  | 'PROHIBITED'
  | 'METADATA_REFERENCE_ONLY'
  | 'OPEN_DATA_ATTRIBUTION'
  | 'OWNER_CONSENT_GRANTED'

export type VerificationStatus = 'UNVERIFIED' | 'IN_PROGRESS' | 'VERIFIED' | 'REJECTED'

export interface ListingImportItem {
  id: number
  sourceUrl: string
  sourceName: string
  externalListingId: string
  dedupeFingerprint: string
  title: string
  districtWard: string
  latitude: number | null
  longitude: number | null
  price: number | null
  area: number | null
  amenities: string[]
  attributionNote: string | null
  collectedAt: string
  lastCheckedAt: string
  reusePermission: ReusePermission
  permissionEvidence: string | null
  verificationStatus: VerificationStatus
  verificationNote: string | null
  verifiedBy: number | null
  verifiedAt: string | null
  importStatus: ImportStatus
  rejectionReason: string | null
  publishedPostId: number | null
  createdAt: string
  updatedAt: string
}

export interface AuditedSourcePolicyItem {
  key: string
  sourceName: string
  domains: string[]
  accessMethod: 'OPEN_API' | 'CONSENT_FEED' | 'RESTRICTED_WEB'
  policy: 'ALLOWED_OPEN_DATA' | 'ALLOWED_WITH_CONSENT' | 'REFERENCE_ONLY'
  defaultReusePermission: ReusePermission
  crawlAllowed: boolean
  minDelayMs: number
  licenseOrTerms: string
  robotsTxtFinding: string
  complianceSummary: string
}

export interface ListingImportsResponse {
  items: ListingImportItem[]
  total: number
  page: number
  limit: number
  hasMore: boolean
  summary: Record<string, number>
  auditedSources: AuditedSourcePolicyItem[]
}

export async function fetchListingImportsApi(params: {
  importStatus?: string
  reusePermission?: string
  verificationStatus?: string
  sourceName?: string
  q?: string
  page?: number
}) {
  const res = await axios.get<{ data: ListingImportsResponse }>(`${base}/listing-imports`, { params })
  return res.data.data
}

export async function discoverOsmHcmcListingsApi(payload: { limit?: number; areaFilter?: string }) {
  const res = await axios.post<{
    data: { fetchedCount: number; insertedCount: number; duplicateCount: number; items: ListingImportItem[] }
  }>(`${base}/listing-imports/discover-osm`, payload)
  return res.data.data
}

export async function registerListingImportApi(payload: {
  sourceUrl: string
  sourceName?: string
  externalListingId?: string
  title: string
  districtWard: string
  price?: number | null
  area?: number | null
  amenities?: string[]
  reusePermission?: ReusePermission
  permissionEvidence?: string
}) {
  const res = await axios.post<{
    data: { insertedCount: number; duplicateCount: number; items: ListingImportItem[] }
  }>(`${base}/listing-imports`, { items: [payload] })
  return res.data.data
}

export async function transitionListingImportApi(
  id: number,
  payload: {
    targetStatus: ImportStatus
    reusePermission?: ReusePermission
    permissionEvidence?: string
    verificationStatus?: VerificationStatus
    verificationNote?: string
    price?: number | null
    area?: number | null
    rejectionReason?: string
  }
) {
  const res = await axios.patch<{ data: ListingImportItem }>(`${base}/listing-imports/${id}/transition`, payload)
  return res.data.data
}
