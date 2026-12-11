import axios from 'axios'

export type PostType = 'FOR_RENT' | 'ROOMMATE' | 'REVIEW'
export type PostStatus = 'DRAFT' | 'PUBLISHED' | 'HIDDEN' | 'CLOSED' | 'RENTED'
export type ModerationStatus = 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED'

export interface MarketplacePost {
  id: number
  authorId: number
  roomId: number | null
  type: PostType
  title: string
  content: string
  price: number | null
  area: number | null
  location: string
  displayLat?: number | null
  displayLng?: number | null
  isLocationBlurred?: boolean
  distanceKm?: number | null
  distanceLabel?: string | null
  roomType: string | null
  amenities: string[]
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
  hasMore: boolean
  nextCursor: number | null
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

export async function fetchEligibleRooms() {
  const res = await axios.get<{ data: { items: EligibleRoomOption[] } }>('/api/v1/posts/eligible-rooms')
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
