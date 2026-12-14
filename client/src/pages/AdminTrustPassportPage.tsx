import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import TrustPassportPanel from '../components/TrustPassportPanel'
import { ShieldCheckIcon } from '../components/Icons'
import {
  AdminVerificationCandidate,
  fetchAdminVerificationCandidatesApi,
} from '../services/postApi'

export default function AdminTrustPassportPage() {
  const [items, setItems] = useState<AdminVerificationCandidate[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [q, setQ] = useState('')
  const [appliedQ, setAppliedQ] = useState('')
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activePost, setActivePost] = useState<AdminVerificationCandidate | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchAdminVerificationCandidatesApi({
        q: appliedQ || undefined,
        filter: filter || undefined,
        page,
        limit: 12,
      })
      setItems(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách tin cần xác minh')
    } finally {
      setLoading(false)
    }
  }, [appliedQ, filter, page])

  useEffect(() => {
    void load()
  }, [load])

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    setPage(1)
    setAppliedQ(q.trim())
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Xác minh Trust Passport' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="w-6 h-6 text-cyan-700" />
              <h1 className="text-2xl font-bold text-slate-900">Quản lý Xác minh Tin đăng (Trust Passport)</h1>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              Ghi nhận bằng chứng xác minh thực tế theo 4 hạng mục, theo dõi thời hạn hiệu lực và thu hồi nhãn không còn hợp lệ. Hệ thống tự động loại trừ 300 tin mẫu [DEMO].
            </p>
          </div>
          <Badge label={`${total} tin chính chủ`} variant="cyan" />
        </div>

        <Card>
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo tiêu đề tin, địa chỉ hoặc tên người đăng..."
              className="input-field flex-1"
            />
            <select
              aria-label="Lọc trạng thái xác minh"
              value={filter}
              onChange={(e) => {
                setPage(1)
                setFilter(e.target.value)
              }}
              className="input-field sm:w-56"
            >
              <option value="">Tất cả tin thật ({total})</option>
              <option value="VERIFIED">Đã có nhãn xác minh</option>
              <option value="UNVERIFIED">Chưa có nhãn xác minh</option>
              <option value="REVOKED_OR_EXPIRED">Có nhãn bị thu hồi / hết hạn</option>
            </select>
            <Button type="submit">Tìm kiếm</Button>
          </form>
        </Card>

        {error && <ErrorMessage message={error} />}

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              title="Không có tin đăng phù hợp"
              description="Chưa có tin đăng thật nào khớp với điều kiện tìm kiếm hiện tại."
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const ts = item.trustSummary
              return (
                <Card key={item.id}>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          label={ts?.badgeLabel || 'Chưa có nhãn xác minh'}
                          variant={ts?.hasVerifiedBadge ? 'success' : 'neutral'}
                        />
                        <Badge label={item.status} variant={item.status === 'PUBLISHED' ? 'cyan' : 'neutral'} />
                        {ts?.isStale && <Badge label="Quá hạn xác nhận phòng" variant="warning" />}
                      </div>
                      <Link
                        to={`/posts/${item.id}`}
                        className="block text-base font-bold text-slate-900 hover:text-cyan-700"
                      >
                        #{item.id} · {item.title}
                      </Link>
                      <p className="text-xs text-slate-600">
                        Người đăng: <strong>{item.author.fullName}</strong> ({item.author.email}) · Khu vực:{' '}
                        {item.location}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.room
                          ? `Gắn phòng ${item.room.roomNumber} (${item.room.houseName} · ${item.room.status})`
                          : 'Tin độc lập chưa gắn mã phòng'}{' '}
                        · Nguồn xác nhận: {ts?.confirmedSourceLabel || 'Chưa ghi nhận'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button size="sm" onClick={() => setActivePost(item)}>
                        Kiểm tra & Cấp/Thu hồi nhãn
                      </Button>
                      <Link
                        to={`/posts/${item.id}`}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                      >
                        Mở trang tin ↗
                      </Link>
                    </div>
                  </div>
                </Card>
              )
            })}

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Trang trước
                </Button>
                <span className="text-xs font-semibold text-slate-600">
                  Trang {page} / {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Trang sau
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <ModalDialog
        isOpen={Boolean(activePost)}
        title={activePost ? `Hồ sơ Trust Passport — Tin #${activePost.id}` : 'Trust Passport'}
        onClose={() => setActivePost(null)}
      >
        {activePost && (
          <div className="max-h-[75vh] overflow-y-auto pr-1">
            <TrustPassportPanel
              postId={activePost.id}
              isAuthor={false}
              onUpdated={() => {
                void load()
              }}
            />
          </div>
        )}
      </ModalDialog>
    </Layout>
  )
}
