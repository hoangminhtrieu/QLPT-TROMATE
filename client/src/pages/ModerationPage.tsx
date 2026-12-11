import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import {
  fetchReportQueue,
  moderatePostApi,
  ReportQueueItem,
  updateReportApi,
} from '../services/opsApi'

const SEVERITY_BADGE: Record<string, { label: string; variant: 'error' | 'warning' | 'neutral' }> = {
  HIGH: { label: 'Nghiêm trọng', variant: 'error' },
  MEDIUM: { label: 'Trung bình', variant: 'warning' },
  LOW: { label: 'Nhẹ', variant: 'neutral' },
}

const STATUS_BADGE: Record<string, { label: string; variant: 'info' | 'warning' | 'success' }> = {
  OPEN: { label: 'Mới (OPEN)', variant: 'info' },
  IN_REVIEW: { label: 'Đang xem xét', variant: 'warning' },
  RESOLVED: { label: 'Đã xử lý', variant: 'success' },
}

type Action =
  | { kind: 'hide' | 'restore'; item: ReportQueueItem }
  | { kind: 'resolve'; item: ReportQueueItem }

export default function ModerationPage() {
  const [items, setItems] = useState<ReportQueueItem[]>([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('')
  const [severity, setSeverity] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchReportQueue({
        status: status || undefined,
        severity: severity || undefined,
        page,
      })
      setItems(res.items)
      setTotal(res.total)
      setHasMore(res.hasMore)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải hàng đợi báo cáo')
    } finally {
      setLoading(false)
    }
  }, [status, severity, page])

  useEffect(() => {
    void load()
  }, [load])

  async function startReview(item: ReportQueueItem) {
    setError(null)
    setNotice(null)
    try {
      await updateReportApi(item.id, 'IN_REVIEW')
      setNotice('Đã chuyển báo cáo sang trạng thái đang xem xét (ghi nhận người xử lý & thời gian).')
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể cập nhật báo cáo')
    }
  }

  async function submitAction(e: FormEvent) {
    e.preventDefault()
    if (!action) return
    setSubmitting(true)
    setError(null)
    setNotice(null)
    try {
      if (action.kind === 'resolve') {
        await updateReportApi(action.item.id, 'RESOLVED', reason.trim())
        setNotice('Đã đóng báo cáo kèm kết luận xử lý.')
      } else {
        await moderatePostApi(action.item.postId, action.kind, reason.trim())
        setNotice(
          action.kind === 'hide'
            ? 'Đã ẩn bài đăng, ghi nhật ký và gửi thông báo lý do cho tác giả.'
            : 'Đã khôi phục bài đăng và thông báo cho tác giả.'
        )
      }
      setAction(null)
      setReason('')
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Thao tác thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const titles = {
    hide: 'Ẩn bài đăng vi phạm',
    restore: 'Khôi phục bài đăng',
    resolve: 'Đóng báo cáo',
  } as const

  return (
    <Layout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Hàng đợi kiểm duyệt</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Xử lý báo cáo bài đăng theo mức độ · Tổng: <strong>{total}</strong> báo cáo
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="mod-status">Trạng thái</label>
            <select
              id="mod-status"
              value={status}
              onChange={(e) => {
                setPage(1)
                setStatus(e.target.value)
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Mọi trạng thái</option>
              <option value="OPEN">OPEN</option>
              <option value="IN_REVIEW">IN_REVIEW</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
            <label className="sr-only" htmlFor="mod-severity">Mức độ</label>
            <select
              id="mod-severity"
              value={severity}
              onChange={(e) => {
                setPage(1)
                setSeverity(e.target.value)
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Mọi mức độ</option>
              <option value="HIGH">Nghiêm trọng</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="LOW">Nhẹ</option>
            </select>
          </div>
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              title="Hàng đợi trống"
              description="Chưa có báo cáo nào khớp bộ lọc hiện tại."
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((r) => {
              const sev = SEVERITY_BADGE[r.severity] || SEVERITY_BADGE.MEDIUM
              const st = STATUS_BADGE[r.status] || STATUS_BADGE.OPEN
              const hidden = r.postModerationStatus === 'REJECTED'
              return (
                <Card key={r.id}>
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge label={sev.label} variant={sev.variant} />
                        <Badge label={st.label} variant={st.variant} />
                        {hidden && <Badge label="Bài đang bị ẩn" variant="error" />}
                      </div>
                      <Link to={`/posts/${r.postId}`} className="block font-bold text-slate-900 hover:text-cyan-700">
                        {r.postTitle}
                      </Link>
                      <p className="text-sm text-slate-700">
                        <strong>Lý do:</strong> {r.reason}
                        {r.detail ? ` — ${r.detail}` : ''}
                      </p>
                      <p className="text-xs text-slate-500">
                        Người báo cáo: {r.reporter.fullName} · {new Date(r.createdAt).toLocaleString('vi-VN')}
                        {r.moderatedAt
                          ? ` · Xử lý bởi #${r.moderatorId} lúc ${new Date(r.moderatedAt).toLocaleString('vi-VN')}`
                          : ''}
                      </p>
                      {r.resolution && <p className="text-xs text-emerald-700">Kết luận: {r.resolution}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {r.status === 'OPEN' && (
                        <Button size="sm" variant="secondary" onClick={() => void startReview(r)}>
                          Nhận xử lý
                        </Button>
                      )}
                      {r.status !== 'RESOLVED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setReason('')
                            setAction({ kind: 'resolve', item: r })
                          }}
                        >
                          Đóng báo cáo
                        </Button>
                      )}
                      {hidden ? (
                        <Button
                          size="sm"
                          onClick={() => {
                            setReason('')
                            setAction({ kind: 'restore', item: r })
                          }}
                        >
                          Khôi phục bài
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            setReason('')
                            setAction({ kind: 'hide', item: r })
                          }}
                        >
                          Ẩn bài vi phạm
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        {(page > 1 || hasMore) && (
          <div className="flex justify-between">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Trang trước
            </Button>
            <Button size="sm" variant="secondary" disabled={!hasMore} onClick={() => setPage((p) => p + 1)}>
              Trang sau
            </Button>
          </div>
        )}

        {action && (
          <ModalDialog isOpen onClose={() => setAction(null)} title={titles[action.kind]}>
            <form onSubmit={(e) => void submitAction(e)} className="space-y-4">
              <p className="text-sm text-slate-600 line-clamp-2">Bài đăng: {action.item.postTitle}</p>
              <div className="form-group">
                <label htmlFor="mod-reason" className="label">
                  {action.kind === 'resolve' ? 'Kết luận xử lý *' : 'Lý do (bắt buộc, gửi cho tác giả) *'}
                </label>
                <textarea
                  id="mod-reason"
                  rows={3}
                  required
                  minLength={5}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setAction(null)}>Hủy</Button>
                <Button type="submit" variant={action.kind === 'hide' ? 'danger' : 'primary'} loading={submitting}>
                  Xác nhận
                </Button>
              </div>
            </form>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
