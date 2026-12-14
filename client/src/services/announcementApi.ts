import axios from 'axios'

export type AnnouncementPriority = 'NORMAL' | 'IMPORTANT' | 'URGENT'

export interface AnnouncementItem {
  id: number
  houseId: number
  authorId: number
  title: string
  content: string
  priority: AnnouncementPriority
  isPinned: boolean
  createdAt: string
  updatedAt: string
  house: {
    id: number
    name: string
    address: string
  }
  author: {
    id: number
    fullName: string
  }
}

export interface LandlordHouseOption {
  id: number
  name: string
  address: string
}

const BASE_URL = '/api/v1/announcements'

// Lấy danh sách khu trọ đang hoạt động của Chủ trọ để chọn khi tạo thông báo
export async function fetchMyActiveHousesApi(): Promise<LandlordHouseOption[]> {
  const res = await axios.get<{ data: { houses: LandlordHouseOption[] } }>('/api/v1/houses/search', {
    params: { status: 'ACTIVE', page: 1 },
  })
  return res.data.data.houses || []
}

// Lấy danh sách thông báo khu trọ
export async function fetchAnnouncementsApi(params?: { houseId?: number; priority?: string }) {
  const res = await axios.get<{ data: { items: AnnouncementItem[] } }>(BASE_URL, { params })
  return res.data.data.items
}

// Chủ trọ tạo thông báo mới
export async function createAnnouncementApi(payload: {
  houseId: number
  title: string
  content: string
  priority: AnnouncementPriority
  isPinned: boolean
}) {
  const res = await axios.post<{ data: AnnouncementItem }>(BASE_URL, payload)
  return res.data.data
}

// Chủ trọ cập nhật / ghim thông báo
export async function updateAnnouncementApi(
  id: number,
  payload: {
    title?: string
    content?: string
    priority?: AnnouncementPriority
    isPinned?: boolean
  }
) {
  const res = await axios.patch<{ data: AnnouncementItem }>(`${BASE_URL}/${id}`, payload)
  return res.data.data
}

// Chủ trọ xóa thông báo
export async function deleteAnnouncementApi(id: number) {
  const res = await axios.delete<{ data: { deletedId: number } }>(`${BASE_URL}/${id}`)
  return res.data.data
}
