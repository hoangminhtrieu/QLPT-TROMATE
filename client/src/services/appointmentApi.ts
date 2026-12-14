import axios from 'axios'

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED'

export interface AppointmentItem {
  id: number
  postId: number
  seekerId: number
  ownerId: number
  scheduledAt: string
  contactPhone: string
  note: string | null
  status: AppointmentStatus
  ownerReply: string | null
  createdAt: string
  updatedAt: string
  post: {
    id: number
    title: string
    location: string
    price: number | null
    isDemo: boolean
  }
  seeker: {
    id: number
    fullName: string
  }
}

const BASE_URL = '/api/v1/appointments'

// Lấy danh sách lịch hẹn của người dùng đang đăng nhập
export async function fetchAppointmentsApi(params?: {
  status?: string
  view?: 'all' | 'incoming' | 'outgoing'
}) {
  const res = await axios.get<{ data: { items: AppointmentItem[] } }>(BASE_URL, { params })
  return res.data.data.items
}

// Người tìm trọ gửi yêu cầu đặt lịch hẹn xem phòng
export async function createAppointmentApi(payload: {
  postId: number
  scheduledAt: string
  contactPhone: string
  note?: string
}) {
  const res = await axios.post<{ data: AppointmentItem }>(BASE_URL, payload)
  return res.data.data
}

// Chủ bài đăng Xác nhận / Từ chối hoặc Người đặt Hủy lịch
export async function updateAppointmentStatusApi(
  id: number,
  payload: { status: 'CONFIRMED' | 'REJECTED' | 'CANCELLED'; ownerReply?: string }
) {
  const res = await axios.patch<{ data: AppointmentItem }>(`${BASE_URL}/${id}/status`, payload)
  return res.data.data
}
