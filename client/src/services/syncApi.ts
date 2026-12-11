import axios from 'axios'

export interface RoomSyncPreview {
  roomId: number
  houseId: number
  houseName: string
  roomNumber: string
  roomStatus: string
  isHidden: boolean
  hasActiveContract: boolean
  suggestedTitle: string
  suggestedContent: string
  price: number
  area: number | null
  capacity: number | null
  location: string
  photoCount: number
  photoUrls?: string[]
  amenities: string[]
  missingFields: Array<'monthlyRent' | 'area' | 'photos'>
  canPublish: boolean
  existingActivePost: {
    id: number
    title: string
    status: string
    needsUpdate: boolean
    needsUpdateReason: string | null
  } | null
}

export interface PartnershipItem {
  id: number
  userId: number
  houseId: number
  status: 'INVITED' | 'ACTIVE' | 'REVOKED'
  createdAt: string
  acceptedAt: string | null
  revokedAt: string | null
  house: { id: number; name: string; address: string; status: string }
  user?: { id: number; fullName: string; email: string }
}

export interface PoolRoomItem {
  roomId: number
  roomNumber: string
  monthlyRent: number
  area: number | null
  capacity: number | null
  description: string | null
  houseId: number
  houseName: string
  houseAddress: string
  photoCount: number
}

export interface ReferralLeadItem {
  id: number
  referralCode: string
  postId: number
  postTitle: string
  roomId: number | null
  roomNumber: string | null
  houseName: string | null
  ctvId: number
  ctvName: string
  landlordId: number
  seekerName: string
  seekerContact: string
  note: string | null
  status: 'NEW' | 'CONTACTED' | 'VIEWED' | 'CONVERTED' | 'CANCELLED'
  commissionAmount: number | null
  commissionStatus: 'UNPAID' | 'PENDING_CONFIRMATION' | 'PAID'
  commissionConfirmedAt: string | null
  createdAt: string
}

export async function fetchRoomSyncPreview(roomId: number) {
  const res = await axios.get<{ data: RoomSyncPreview }>(`/api/v1/sync/rooms/${roomId}/preview`)
  return res.data.data
}

export async function oneClickPublishRoomApi(
  roomId: number,
  payload: {
    title?: string
    content?: string
    roomType?: string
    depositAmount?: number | null
    minLeaseMonths?: number | null
    noticeDays?: number | null
    photos?: string[]
    updateExisting?: boolean
  } = {}
) {
  const res = await axios.post<{ data: { post: any; action: 'CREATED' | 'UPDATED' } }>(
    `/api/v1/sync/rooms/${roomId}/publish`,
    payload
  )
  return res.data.data
}

export async function reopenSyncedPostApi(postId: number, confirmPreview: boolean, refreshFromRoom = true) {
  const res = await axios.post(`/api/v1/sync/posts/${postId}/reopen`, { confirmPreview, refreshFromRoom })
  return res.data.data
}

export async function dismissUpdateWarningApi(postId: number) {
  const res = await axios.post(`/api/v1/sync/posts/${postId}/dismiss-update`)
  return res.data.data
}

export async function fetchPartnershipsApi() {
  const res = await axios.get<{ data: { asLandlord: PartnershipItem[]; asCtv: PartnershipItem[] } }>('/api/v1/partnerships')
  return res.data.data
}

export async function inviteCollaboratorApi(houseId: number, email: string) {
  const res = await axios.post<{ data: PartnershipItem }>('/api/v1/partnerships/invite', { houseId, email })
  return res.data.data
}

export async function acceptPartnershipApi(id: number) {
  const res = await axios.post<{ data: PartnershipItem }>(`/api/v1/partnerships/${id}/accept`)
  return res.data.data
}

export async function revokePartnershipApi(id: number) {
  const res = await axios.post<{ data: PartnershipItem }>(`/api/v1/partnerships/${id}/revoke`)
  return res.data.data
}

export async function fetchCollaboratorPoolApi() {
  const res = await axios.get<{ data: { items: PoolRoomItem[] } }>('/api/v1/partnerships/pool')
  return res.data.data.items
}

export async function publishCtvReferralPostApi(roomId: number, payload: { title?: string; content?: string } = {}) {
  const res = await axios.post(`/api/v1/partnerships/rooms/${roomId}/post`, payload)
  return res.data.data
}

export async function submitReferralLeadApi(payload: {
  referralCode: string
  seekerName: string
  seekerContact: string
  note?: string
}) {
  const res = await axios.post('/api/v1/partnerships/leads', payload)
  return res.data.data
}

export async function fetchReferralLeadsApi() {
  const res = await axios.get<{ data: { items: ReferralLeadItem[] } }>('/api/v1/partnerships/referrals')
  return res.data.data.items
}

export async function updateReferralLeadApi(
  id: number,
  payload: { status?: string; commissionAmount?: number | null; commissionStatus?: string }
) {
  const res = await axios.patch(`/api/v1/partnerships/referrals/${id}`, payload)
  return res.data.data
}
