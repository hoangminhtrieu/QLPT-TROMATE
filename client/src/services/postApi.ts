import axios from 'axios'

export type PostType = 'FOR_RENT' | 'ROOMMATE' | 'REVIEW'
export type PostStatus = 'DRAFT' | 'PUBLISHED' | 'HIDDEN' | 'CLOSED' | 'RENTED'
export type ModerationStatus = 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED'

export interface MarketplacePost {
  id: number
  authorId: number
  roomId: number | null
  type: PostType
  isDemo?: boolean
  detectedArea?: string | null
  detectedAreaCode?: string | null
  title: string
  content: string
  price: number | null
  depositAmount?: number | null
  minLeaseMonths?: number | null
  noticeDays?: number | null
  area: number | null
  location: string
  displayLat?: number | null
  displayLng?: number | null
  isLocationBlurred?: boolean
  distanceKm?: number | null
  distanceLabel?: string | null
  roomType: string | null
  amenities: string[]
  videoUrl?: string | null
  contactName?: string | null
  contactPhone?: string | null
  shareScope: string | null
  rating: number | null
  status: PostStatus
  moderationStatus: ModerationStatus
  needsUpdate?: boolean
  needsUpdateReason?: string | null
  referralCode?: string | null
  likesCount: number
  savesCount: number
  commentsCount: number
  createdAt: string
  updatedAt: string
  author: {
    id: number
    fullName: string
    avatarUrl: string | null
    roles: string[]
  }
  photos: Array<{ id: number; url: string; sortOrder: number }>
  room: {
    id: number
    roomNumber: string
    status: string
    monthlyRent: number
    area: number | null
    capacity: number | null
    houseId: number
    houseName: string
    houseAddress: string
  } | null
  isLiked: boolean
  isSaved: boolean
  statusConfirmedAt?: string | null
  statusConfirmedSource?: string | null
  trustSummary?: CompactTrustSummary | null
}

export type VerificationType =
  | 'OWNER_IDENTITY'
  | 'PROPERTY_ADDRESS'
  | 'PRICE_TRANSPARENCY'
  | 'PHOTO_AUTHENTICITY'

export interface CompactTrustSummary {
  hasVerifiedBadge: boolean
  activeVerifiedCount: number
  totalCategories: number
  verifiedTypes: VerificationType[]
  badgeLabel: string
  confirmedAt: string
  confirmedSource: string
  confirmedSourceLabel: string
  daysSinceConfirmed: number
  staleThresholdDays: number
  isStale: boolean
  staleWarning: string | null
}

export interface TrustPassportCategory {
  type: VerificationType
  label: string
  shortLabel: string
  description: string
  status: 'VERIFIED' | 'UNVERIFIED' | 'EXPIRED' | 'REVOKED'
  verificationId: number | null
  evidenceType: string | null
  evidenceTypeLabel: string | null
  publicSummary: string | null
  evidenceRef: string | null
  verifiedBy: number | null
  verifierName: string | null
  verifiedAt: string | null
  expiresAt: string | null
  revokedAt: string | null
  revokedReason: string | null
}

export interface TrustPassportResponse {
  postId: number
  isDemo: boolean
  hasVerifiedBadge: boolean
  overallState: 'FULLY_VERIFIED' | 'PARTIALLY_VERIFIED' | 'REVOKED_OR_EXPIRED' | 'UNVERIFIED'
  activeVerifiedCount: number
  totalCategories: number
  badgeLabel: string
  policyNote: string
  categories: TrustPassportCategory[]
  vacancyConfirmation: {
    confirmedAt: string
    source: string
    sourceLabel: string
    roomLinked: boolean
    roomNumber: string | null
    roomStatus: string | null
    houseName: string | null
    needsUpdate: boolean
    needsUpdateReason: string | null
    daysSinceConfirmed: number
    staleThresholdDays: number
    isStale: boolean
    staleWarning: string | null
    recentHistory: Array<{
      id: number
      source: string
      sourceLabel: string
      roomStatusSnapshot: string | null
      note: string | null
      confirmedAt: string
    }>
  }
}

export interface AdminVerificationCandidate {
  id: number
  title: string
  location: string
  price: number | null
  area: number | null
  status: PostStatus
  moderationStatus: ModerationStatus
  author: {
    id: number
    fullName: string
    email: string
    roles: string[]
  }
  room: {
    id: number
    roomNumber: string
    status: string
    isHidden: boolean
    houseName: string
    houseStatus: string
  } | null
  trustSummary: CompactTrustSummary | null
  updatedAt: string
}

export interface PostComment {
  id: number
  postId: number
  authorId: number
  parentId: number | null
  content: string
  createdAt: string
  updatedAt: string
  author: {
    id: number
    fullName: string
    avatarUrl: string | null
  }
}

export interface EligibleRoomOption {
  id: number
  roomNumber: string
  monthlyRent: number
  area: number | null
  capacity: number | null
  houseId: number
  houseName: string
  houseAddress: string
  photoUrls?: string[]
}

export interface PublicFeedResponse {
  items: MarketplacePost[]
  total: number
  page: number
  limit: number
  totalPages?: number
  hasMore: boolean
  nextCursor: number | null
  demoMode?: boolean
}

export interface HcmcDistrictStat {
  code: string
  name: string
  shortLabel: string
  zone: 'CENTRAL' | 'EAST_THUDUC' | 'SOUTH' | 'NORTH_WEST' | 'SUBURBAN'
  zoneLabel: string
  legacyNote: string
  wards2025: string[]
  highlights: string
  centerLat: number
  centerLng: number
  count: number
  demoCount: number
  realCount: number
  minPrice: number | null
  maxPrice: number | null
}

export interface HcmcDistrictDiscoveryResponse {
  demoMode: boolean
  totalListings: number
  totalDemoListings: number
  totalRealListings: number
  areas: HcmcDistrictStat[]
}

export interface RelatedPostsResponse {
  areaName: string | null
  sameArea: MarketplacePost[]
  similarPrice: MarketplacePost[]
}

export function priceRangeFromPreset(preset: string): { minPrice?: number; maxPrice?: number } {
  switch (preset) {
    case 'Dưới 3 triệu':
      return { maxPrice: 3000000 }
    case '3 - 5 triệu':
      return { minPrice: 3000000, maxPrice: 5000000 }
    case '5 - 8 triệu':
      return { minPrice: 5000000, maxPrice: 8000000 }
    case 'Trên 8 triệu':
      return { minPrice: 8000000 }
    default:
      return {}
  }
}

export function areaRangeFromPreset(preset: string): { minArea?: number; maxArea?: number } {
  switch (preset) {
    case 'Dưới 20 m²':
      return { maxArea: 20 }
    case '20 - 35 m²':
      return { minArea: 20, maxArea: 35 }
    case '35 - 50 m²':
      return { minArea: 35, maxArea: 50 }
    case 'Trên 50 m²':
      return { minArea: 50 }
    default:
      return {}
  }
}

export async function fetchPublicPosts(params: Record<string, string | number | undefined>) {
  const res = await axios.get<{ data: PublicFeedResponse }>('/api/v1/posts', { params })
  return res.data.data
}

export async function fetchHcmcDistrictDiscoveryApi() {
  const res = await axios.get<{ data: HcmcDistrictDiscoveryResponse }>('/api/v1/posts/districts')
  return res.data.data
}

export async function fetchRelatedPostsApi(postId: number) {
  const res = await axios.get<{ data: RelatedPostsResponse }>(`/api/v1/posts/${postId}/related`)
  return res.data.data
}

export async function fetchMyPosts(status?: string) {
  const res = await axios.get<{ data: { items: MarketplacePost[] } }>('/api/v1/posts/mine', {
    params: status ? { status } : undefined,
  })
  return res.data.data.items
}

export async function fetchSavedPosts() {
  const res = await axios.get<{ data: { items: MarketplacePost[] } }>('/api/v1/posts/saved')
  return res.data.data.items
}

export async function fetchEligibleRooms(roleContext?: string) {
  const res = await axios.get<{ data: { items: EligibleRoomOption[] } }>(
    '/api/v1/posts/eligible-rooms',
    { params: roleContext ? { roleContext } : undefined }
  )
  return res.data.data.items
}

export async function fetchPostDetail(id: number) {
  const res = await axios.get<{ data: MarketplacePost }>(`/api/v1/posts/${id}`)
  return res.data.data
}

export async function createPostApi(payload: Record<string, unknown>) {
  const res = await axios.post<{ data: MarketplacePost }>('/api/v1/posts', payload)
  return res.data.data
}

export async function updatePostApi(id: number, payload: Record<string, unknown>) {
  const res = await axios.patch<{ data: MarketplacePost }>(`/api/v1/posts/${id}`, payload)
  return res.data.data
}

export async function publishPostApi(id: number) {
  const res = await axios.post<{ data: MarketplacePost }>(`/api/v1/posts/${id}/publish`)
  return res.data.data
}

export async function hidePostApi(id: number) {
  const res = await axios.post<{ data: MarketplacePost }>(`/api/v1/posts/${id}/hide`)
  return res.data.data
}

export async function closePostApi(id: number) {
  const res = await axios.post<{ data: MarketplacePost }>(`/api/v1/posts/${id}/close`)
  return res.data.data
}

export async function moderatePostApi(id: number, moderationStatus: 'APPROVED' | 'REJECTED') {
  const res = await axios.post<{ data: MarketplacePost }>(`/api/v1/posts/${id}/moderate`, { moderationStatus })
  return res.data.data
}

export async function toggleLikeApi(id: number) {
  const res = await axios.post<{ data: { postId: number; liked: boolean; likesCount: number } }>(
    `/api/v1/posts/${id}/like`
  )
  return res.data.data
}

export async function toggleSaveApi(id: number) {
  const res = await axios.post<{ data: { postId: number; saved: boolean; savesCount: number } }>(
    `/api/v1/posts/${id}/save`
  )
  return res.data.data
}

export async function reportPostApi(id: number, reason: string, detail?: string, severity?: string) {
  const res = await axios.post(`/api/v1/posts/${id}/report`, { reason, detail, severity })
  return res.data.data
}

export async function fetchCommentsApi(postId: number) {
  const res = await axios.get<{ data: { items: PostComment[] } }>(`/api/v1/posts/${postId}/comments`)
  return res.data.data.items
}

export async function createCommentApi(postId: number, content: string, parentId?: number | null) {
  const res = await axios.post<{ data: PostComment }>(`/api/v1/posts/${postId}/comments`, {
    content,
    parentId: parentId ?? undefined,
  })
  return res.data.data
}

export async function updateCommentApi(commentId: number, content: string) {
  const res = await axios.patch<{ data: PostComment }>(`/api/v1/posts/comments/${commentId}`, { content })
  return res.data.data
}

export async function deleteCommentApi(commentId: number) {
  const res = await axios.delete(`/api/v1/posts/comments/${commentId}`)
  return res.data.data
}

export interface TrueRentLineItem {
  code: 'RENT' | 'ELECTRIC' | 'WATER' | 'SERVICE' | 'DEPOSIT'
  scope: 'RECURRING' | 'ONE_TIME_MOVE_IN'
  label: string
  formula: string
  quantity: number
  unit: string
  unitPrice: number
  amount: number
  source: 'POST_DISCLOSED' | 'HOUSE_CONFIG' | 'SEEKER_ASSUMPTION' | 'UNDISCLOSED'
  sourceLabel: string
}

export interface TrueRentEstimateData {
  postId: number
  postType: PostType
  isEstimateOnly: boolean
  disclaimer: string
  inputs: {
    electricKwh: number
    waterM3: number
    occupants: number
    waterBillingMode: 'METERED' | 'PER_PERSON'
    assumedElectricRate: number | null
    assumedWaterRate: number | null
    assumedDeposit: number | null
  }
  configuredRates: {
    monthlyRent: number | null
    depositAmount: number | null
    electricRate: number | null
    waterRate: number | null
    waterBillingMode: 'METERED' | 'PER_PERSON' | null
    minLeaseMonths: number | null
    noticeDays: number | null
    roomCapacity: number | null
  }
  recurringLines: TrueRentLineItem[]
  depositLine: TrueRentLineItem
  totals: {
    recurringMonthlyTotal: number
    moveInOneTimeTotal: number
    firstMonthTotal: number
  }
  assumptions: string[]
  warnings: string[]
  disclosure: {
    totalChecked: number
    providedCount: number
    missingCount: number
    completenessPercent: number
    providedItems: Array<{
      key: string
      label: string
      category: 'COST' | 'TERM'
      valueText: string
      sourceLabel: string
    }>
    missingItems: Array<{
      key: string
      label: string
      category: 'COST' | 'TERM'
      impact: string
      questionToAsk: string
    }>
  }
  preDepositChecklist: Array<{
    id: string
    title: string
    guidance: string
    priority: 'CRITICAL' | 'RECOMMENDED'
    linkedMissingKeys: string[]
    needsExtraAttention: boolean
  }>
  contractSync: {
    isLinkedToRoom: boolean
    roomStatus: string | null
    hasActiveContract: boolean
    postStatus: string
    isAvailableToRent: boolean
    isConsistent: boolean
    summaryLabel: string
  }
}

export async function fetchPostTrueRentApi(postId: number) {
  const res = await axios.get<{ data: TrueRentEstimateData }>(`/api/v1/posts/${postId}/truerent`)
  return res.data.data
}

export async function estimatePostTrueRentApi(
  postId: number,
  payload: {
    electricKwh?: number
    waterM3?: number
    occupants?: number
    assumedElectricRate?: number | null
    assumedWaterRate?: number | null
    assumedDeposit?: number | null
  }
) {
  const res = await axios.post<{ data: TrueRentEstimateData }>(`/api/v1/posts/${postId}/truerent/estimate`, payload)
  return res.data.data
}

export async function fetchPostTrustPassportApi(postId: number) {
  const res = await axios.get<{ data: TrustPassportResponse }>(`/api/v1/posts/${postId}/trust-passport`)
  return res.data.data
}

export async function grantPostVerificationApi(
  postId: number,
  payload: {
    verificationType: VerificationType
    evidenceType: string
    publicSummary: string
    evidenceRef: string
    validDays?: number
  }
) {
  const res = await axios.post<{ data: TrustPassportResponse }>(`/api/v1/posts/${postId}/verifications`, payload)
  return res.data.data
}

export async function revokePostVerificationApi(postId: number, verificationId: number, reason: string) {
  const res = await axios.post<{ data: TrustPassportResponse }>(
    `/api/v1/posts/${postId}/verifications/${verificationId}/revoke`,
    { reason }
  )
  return res.data.data
}

export async function confirmPostAvailabilityApi(postId: number, note?: string) {
  const res = await axios.post<{ data: TrustPassportResponse }>(`/api/v1/posts/${postId}/confirm-availability`, {
    note,
  })
  return res.data.data
}

export async function fetchAdminVerificationCandidatesApi(params?: {
  q?: string
  filter?: string
  page?: number
  limit?: number
}) {
  const res = await axios.get<{
    data: { items: AdminVerificationCandidate[]; total: number; page: number; limit: number; totalPages: number }
  }>('/api/v1/posts/admin/verification-candidates', { params })
  return res.data.data
}

export interface TrueRentComparisonRoom {
  postId: number
  title: string
  location: string
  area: number | null
  roomType: string
  amenities: string[]
  coverUrl: string
  isDemo: boolean
  trustSummary: CompactTrustSummary | null
  costs: {
    monthlyRent: number
    rentSourceLabel: string
    electricAmount: number
    electricUnitPrice: number
    electricFormula: string
    electricSource: string
    waterAmount: number
    waterUnitPrice: number
    waterUnit: string
    waterFormula: string
    waterSource: string
    serviceFeesTotal: number
    serviceLines: Array<{ label: string; formula: string; amount: number }>
    depositAmount: number
    depositFormula: string
    depositSource: string
    recurringMonthlyTotal: number
    firstMonthTotal: number
  }
  leaseTerms: {
    minLeaseMonths: number | null
    noticeDays: number | null
    roomCapacity: number | null
  }
  disclosure: {
    completenessPercent: number
    providedCount: number
    missingCount: number
    missingLabels: string[]
  }
  contractSync: {
    isLinkedToRoom: boolean
    roomStatus: string | null
    hasActiveContract: boolean
    isAvailableToRent: boolean
    summaryLabel: string
  }
  warnings: string[]
}

export interface TrueRentComparisonResponse {
  maxCompareRooms: number
  isEstimateOnly: boolean
  disclaimer: string
  sharedInputs: {
    electricKwh: number
    waterM3: number
    occupants: number
  }
  highlights: {
    lowestRecurringPostId: number
    lowestFirstMonthPostId: number
    mostTransparentPostId: number
    recurringSpread: number
    firstMonthSpread: number
  }
  rooms: TrueRentComparisonRoom[]
}

export async function comparePostsTrueRentApi(payload: {
  postIds: number[]
  electricKwh?: number
  waterM3?: number
  occupants?: number
  assumedElectricRate?: number | null
  assumedWaterRate?: number | null
  assumedDeposit?: number | null
}) {
  const res = await axios.post<{ data: TrueRentComparisonResponse }>('/api/v1/posts/truerent/compare', payload)
  return res.data.data
}

export interface ShareTemplateItem {
  id: 'TRANSPARENT_COST' | 'COMMUNITY_GROUP' | 'ZALO_QUICK'
  label: string
  description: string
  content: string
}

export interface PostSocialShareKit {
  postId: number
  postType: PostType
  isDemo: boolean
  isPublicStatus: boolean
  shareUrl: string
  isPublicHttpsDomain: boolean
  summaryLine: string
  platforms: {
    facebook: {
      supported: boolean
      shareDialogUrl: string
      requiresPublicHttpsForCardPreview: boolean
      guidance: string
    }
    zalo: {
      supported: boolean
      shareUrl: string
      supportsNativeWebShare: boolean
      requiresPublicHttpsForCardPreview: boolean
      guidance: string
    }
  }
  openGraphMeta: {
    title: string
    description: string
    url: string
    image: string
  }
  complianceNote: string
  templates: ShareTemplateItem[]
}

export async function fetchPostShareKitApi(postId: number, origin?: string) {
  const res = await axios.get<{ data: PostSocialShareKit }>(`/api/v1/posts/${postId}/share-kit`, {
    params: origin ? { origin } : undefined,
  })
  return res.data.data
}
