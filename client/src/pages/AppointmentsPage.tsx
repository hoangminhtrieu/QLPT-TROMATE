import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import { ClockIcon, MapPinIcon } from '../components/Icons'
import { useAuth } from '../services/authContext'
import {
  AppointmentItem,
  AppointmentStatus,
  fetchAppointmentsApi,
  updateAppointmentStatusApi,
} from '../services/appointmentApi'

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; variant: 'warning' | 'success' | 'error' | 'neutral' }
> = {
  PENDING: { label: 'Chờ xác nhận', variant: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận', variant: 'success' },
  REJECTED: { label: 'Từ chối', variant: 'error' },
  CANCELLED: { label: 'Đã hủy', variant: 'neutral' },
}

export default function AppointmentsPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<AppointmentItem[]>([])
  const [view, setView] = useState<'all' | 'incoming' | 'outgoing'>('all')
  const [statusFilter, setStatusFilter] = useState('')
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAppointmentsApi({
        view,
        status: statusFilter || undefined,
      })
      setItems(data)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách lịch hẹn xem phòng')
    } finally {
      setLoading(false)
    }
  }, [view, statusFilter])

  useEffect(() => {
    void loadData()
  }, [loadData])

  async function handleStatusChange(
    id: number,
    nextStatus: 'CONFIRMED' | 'REJECTED' | 'CANCELLED'
  ) {
    setActingId(id)
    setError(null)
    setNotice(null)
    try {
      const reply = replyDrafts[id]?.trim()
      await updateAppointmentStatusApi(id, {
        status: nextStatus,
        ownerReply: reply || undefined,
      })
      setNotice(
        nextStatus === 'CONFIRMED'
          ? 'Đã xác nhận lịch hẹn xem phòng.'
          : nextStatus === 'REJECTED'
            ? 'Đã từ chối lịch hẹn xem phòng.'
            : 'Đã hủy lịch hẹn xem phòng.'
      )
      await loadData()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Cập nhật trạng thái lịch hẹn thất bại')
    } finally {
      setActingId(null)
    }
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Bảng điều khiển', to: '/dashboard' },
        { label: 'Lịch hẹn xem phòng' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Lịch hẹn xem phòng</h1>
            <p className="text-sm text-slate-600 mt-1">
              Theo dõi các yêu cầu đặt lịch đi xem phòng và xác nhận thời gian tiếp khách từ bài đăng.
            </p>
          </div>
          <Link
            to="/tim-phong"
            className="inline-flex items-center justify-center rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white px-4 py-2.5 text-sm font-semibold transition-colors"
          >
            Tìm phòng & Đặt lịch mới
          </Link>
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800"
          >
            {notice}
          </div>
        )}

        {/* Bộ lọc nhóm lịch hẹn & trạng thái */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: 'Tất cả lịch hẹn' },
              { key: 'incoming', label: 'Khách hẹn xem phòng của tôi' },
              { key: 'outgoing', label: 'Lịch tôi đặt đi xem' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setView(tab.key as 'all' | 'incoming' | 'outgoing')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  view === tab.key
                    ? 'bg-[#0F2942] text-white border-[#0F2942]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-cyan-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="appt-status-filter" className="sr-only">
              Lọc theo trạng thái
            </label>
            <select
              id="appt-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
            >
              <option value="">Mọi trạng thái</option>
              <option value="PENDING">Chờ xác nhận</option>
              <option value="CONFIRMED">Đã xác nhận</option>
              <option value="REJECTED">Từ chối</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có lịch hẹn xem phòng nào"
              description="Người tìm trọ có thể mở trang chi tiết bài đăng và bấm 'Đặt lịch hẹn xem phòng' để gửi yêu cầu."
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const meta = STATUS_META[item.status] || { label: item.status, variant: 'neutral' as const }
              const isOwner = user?.id === item.ownerId
              const isSeeker = user?.id === item.seekerId

              return (
                <Card key={item.id}>
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge label={meta.label} variant={meta.variant} />
                        <Badge
                          label={isOwner ? 'Khách hẹn xem bài của bạn' : 'Lịch bạn đặt đi xem'}
                          variant="cyan"
                        />
                        {item.post.isDemo && <Badge label="DEMO" variant="warning" />}
                      </div>
                      <span className="text-xs text-slate-400">Mã lịch #{item.id}</span>
                    </div>

                    <Link
                      to={`/posts/${item.post.id}`}
                      className="block text-base sm:text-lg font-bold text-slate-900 hover:text-cyan-700"
                    >
                      {item.post.title}
                    </Link>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-slate-700">
                      <p className="inline-flex items-center gap-1.5 font-semibold text-[#0F2942]">
                        <ClockIcon className="w-4 h-4 text-cyan-700 shrink-0" />
                        <span>Thời gian hẹn: {new Date(item.scheduledAt).toLocaleString('vi-VN')}</span>
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-slate-600">
                        <MapPinIcon className="w-4 h-4 text-cyan-700 shrink-0" />
                        <span className="truncate">{item.post.location}</span>
                      </p>
                      <p>
                        Người đặt: <strong>{item.seeker.fullName}</strong>
                      </p>
                      <p>
                        SĐT liên hệ: <strong>{item.contactPhone}</strong>
                      </p>
                    </div>

                    {item.note && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs sm:text-sm text-slate-700">
                        <strong>Ghi chú của khách:</strong> {item.note}
                      </div>
                    )}

                    {item.ownerReply && (
                      <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3 text-xs sm:text-sm text-cyan-900">
                        <strong>Phản hồi từ người đăng tin:</strong> {item.ownerReply}
                      </div>
                    )}

                    {/* Nút thao tác theo đúng vai trò */}
                    {item.status === 'PENDING' && isOwner && (
                      <div className="pt-2 border-t border-slate-100 space-y-2.5">
                        <input
                          type="text"
                          value={replyDrafts[item.id] ?? ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Nhập lời nhắn cho người xem phòng (VD: Đến cổng gọi chuông phòng bảo vệ)..."
                          className="input-field text-sm bg-slate-50 focus:bg-white"
                          maxLength={500}
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            loading={actingId === item.id}
                            onClick={() => void handleStatusChange(item.id, 'CONFIRMED')}
                          >
                            Xác nhận lịch hẹn
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            loading={actingId === item.id}
                            onClick={() => void handleStatusChange(item.id, 'REJECTED')}
                          >
                            Từ chối
                          </Button>
                        </div>
                      </div>
                    )}

                    {item.status === 'PENDING' && isSeeker && (
                      <div className="pt-2 border-t border-slate-100 flex justify-end">
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={actingId === item.id}
                          onClick={() => void handleStatusChange(item.id, 'CANCELLED')}
                        >
                          Hủy lịch hẹn
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </Layout>
  )
}
