import axios from 'axios'

type ApiError = { error?: { message?: string; details?: Record<string, string[]> } }

export function roomError(error: unknown) {
  const info = axios.isAxiosError<ApiError>(error) ? error.response?.data.error : undefined
  const detail = Object.values(info?.details ?? {}).flat()[0]
  return detail ?? info?.message ?? (error instanceof Error && !axios.isAxiosError(error) ? error.message : 'Không thể hoàn tất thao tác. Vui lòng thử lại.')
}
