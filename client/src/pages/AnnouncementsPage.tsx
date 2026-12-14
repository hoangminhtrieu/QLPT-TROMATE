import { FormEvent, useCallback, useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import { BuildingIcon, ClockIcon } from '../components/Icons'
import { useAuth } from '../services/authContext'
import {
  AnnouncementItem,
  AnnouncementPriority,
  createAnnouncementApi,
  deleteAnnouncementApi,
  fetchAnnouncementsApi,
  fetchMyActiveHousesApi,
  LandlordHouseOption,
  updateAnnouncementApi,
} from '../services/announcementApi'

const PRIORITY_META: Record<
  AnnouncementPriority,
  { label: string; variant: 'neutral' | 'warning' | 'error' }
> = {
  NORMAL: { label: 'Thông tin chung', variant: 'neutral' },
  IMPORTANT: { label: 'Quan trọng', variant: 'warning' },
  URGENT: { label: 'Khẩn cấp', variant: 'error' },
}

export default function AnnouncementsPage() {
  const { user } = useAuth()
  const rawRoles = user?.roles as unknown
  const roles: string[] = Array.isArray(rawRoles)
    ? (rawRoles as string[])
    : typeof rawRoles === 'string'
      ? rawRoles.split(',').map((r) => r.trim())
      : []
  const isLandlord = roles.includes('LANDLORD')

  const [houses, setHouses] = useState<LandlordHouseOption[]>([])
  const [items, setItems] = useState<AnnouncementItem[]>([])
  const [filterHouseId, setFilterHouseId] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Form state cho Chủ trọ tạo thông báo mới
  const [houseId, setHouseId] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [priority, setPriority] = useState<AnnouncementPriority>('NORMAL')
  const [isPinned, setIsPinned] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isLandlord) return
    fetchMyActiveHousesApi()
      .then((list) => {
        setHouses(list)
        if (list.length > 0) setHouseId(String(list[0].id))
      })
      .catch(() => setHouses([]))
  }, [isLandlord])

  const loadAnnouncements = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAnnouncementsApi({
        houseId: filterHouseId ? Number(filterHouseId) : undefined,
        priority: filterPriority || undefined,
      })
      setItems(data)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải bảng thông báo khu trọ')
    } finally {
      setLoading(false)
    }
  }, [filterHouseId, filterPriority])

  useEffect(() => {
    void loadAnnouncements()
  }, [loadAnnouncements])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!houseId) {
      setError('Vui lòng chọn khu trọ để đăng thông báo')
      return
    }
    setSubmitting(true)
    setError(null)
    setNotice(null)
    try {
      await createAnnouncementApi({
        houseId: Number(houseId),
        title: title.trim(),
        content: content.trim(),
        priority,
        isPinned,
      })
      setTitle('')
      setContent('')
      setPriority('NORMAL')
      setIsPinned(false)
      setNotice('Đã đăng thông báo mới lên bảng tin khu trọ.')
      await loadAnnouncements()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể đăng thông báo')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleTogglePin(item: AnnouncementItem) {
    setError(null)
    setNotice(null)
    try {
      await updateAnnouncementApi(item.id, { isPinned: !item.isPinned })
      setNotice(item.isPinned ? 'Đã bỏ ghim thông báo.' : 'Đã ghim thông báo lên đầu bảng tin.')
      await loadAnnouncements()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể cập nhật ghim thông báo')
    }
  }

  async function handleDelete(id: number) {
    setError(null)
    setNotice(null)
    try {
      await deleteAnnouncementApi(id)
      setNotice('Đã xóa thông báo khỏi bảng tin khu trọ.')
      await loadAnnouncements()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể xóa thông báo')
    }
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Bảng điều khiển', to: '/dashboard' },
        { label: 'Bảng thông báo khu trọ' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Bảng thông báo khu trọ</h1>
          <p className="text-sm text-slate-600 mt-1">
            {isLandlord
              ? 'Đăng thông báo nội quy, lịch bảo trì điện nước và ghim các tin quan trọng cho cư dân từng khu trọ.'
              : 'Cập nhật nội quy, lịch bảo trì và thông báo mới nhất từ Chủ trọ nơi bạn đang lưu trú.'}
          </p>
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

        {/* Biểu mẫu tạo thông báo dành riêng cho Chủ trọ */}
        {isLandlord && (
          <Card title="Đăng thông báo mới cho khu trọ">
            {houses.length === 0 ? (
              <p className="text-sm text-slate-600">
                Bạn chưa có khu trọ đang hoạt động nào. Hãy tạo khu trọ trước khi đăng thông báo.
              </p>
            ) : (
              <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group">
                    <label htmlFor="ann-house" className="label">
                      Khu trọ áp dụng *
                    </label>
                    <select
                      id="ann-house"
                      value={houseId}
                      onChange={(e) => setHouseId(e.target.value)}
                      className="input-field bg-slate-50 focus:bg-white"
                      required
                    >
                      {houses.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="ann-priority" className="label">
                      Mức độ thông báo
                    </label>
                    <select
                      id="ann-priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                      className="input-field bg-slate-50 focus:bg-white"
                    >
                      <option value="NORMAL">Thông tin chung</option>
                      <option value="IMPORTANT">Quan trọng</option>
                      <option value="URGENT">Khẩn cấp</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="ann-title" className="label">
                    Tiêu đề thông báo *
                  </label>
                  <input
                    id="ann-title"
                    type="text"
                    required
                    maxLength={150}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Thông báo lịch vệ sinh bồn nước sáng Chủ Nhật"
                    className="input-field bg-slate-50 focus:bg-white"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ann-content" className="label">
                    Nội dung chi tiết *
                  </label>
                  <textarea
                    id="ann-content"
                    rows={3}
                    required
                    maxLength={3000}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Nhập nội dung chi tiết gửi đến toàn bộ khách thuê trong khu trọ..."
                    className="input-field bg-slate-50 focus:bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isPinned}
                      onChange={(e) => setIsPinned(e.target.checked)}
                      className="rounded border-slate-300 text-cyan-600"
                    />
                    <span>Ghim thông báo này lên đầu bảng tin</span>
                  </label>

                  <Button type="submit" loading={submitting}>
                    Đăng thông báo
                  </Button>
                </div>
              </form>
            )}
          </Card>
        )}

        {/* Thanh lọc danh sách thông báo */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold text-slate-900">
            Danh sách thông báo ({items.length})
          </span>

          <div className="flex flex-wrap gap-2.5">
            {isLandlord && houses.length > 0 && (
              <>
                <label htmlFor="flt-ann-house" className="sr-only">
                  Lọc theo khu trọ
                </label>
                <select
                  id="flt-ann-house"
                  value={filterHouseId}
                  onChange={(e) => setFilterHouseId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
                >
                  <option value="">Tất cả khu trọ</option>
                  {houses.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </>
            )}

            <label htmlFor="flt-ann-priority" className="sr-only">
              Lọc theo mức độ
            </label>
            <select
              id="flt-ann-priority"
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
            >
              <option value="">Mọi mức độ</option>
              <option value="NORMAL">Thông tin chung</option>
              <option value="IMPORTANT">Quan trọng</option>
              <option value="URGENT">Khẩn cấp</option>
            </select>
          </div>
        </div>

        {/* Danh sách thông báo */}
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có thông báo nào"
              description={
                isLandlord
                  ? 'Hãy đăng thông báo đầu tiên ở biểu mẫu phía trên để gửi tới cư dân trong khu trọ.'
                  : 'Hiện khu trọ bạn đang thuê chưa có thông báo mới.'
              }
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const pMeta = PRIORITY_META[item.priority] || PRIORITY_META.NORMAL
              return (
                <Card
                  key={item.id}
                  className={item.isPinned ? 'border-cyan-400 ring-1 ring-cyan-100' : ''}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.isPinned && <Badge label="Đã ghim đầu trang" variant="cyan" />}
                        <Badge label={pMeta.label} variant={pMeta.variant} />
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                          <BuildingIcon className="w-3.5 h-3.5 text-cyan-700" />
                          <span>{item.house.name}</span>
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <ClockIcon className="w-3.5 h-3.5" />
                        <span>{new Date(item.createdAt).toLocaleString('vi-VN')}</span>
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-slate-900">{item.title}</h2>
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {item.content}
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>Người đăng: {item.author.fullName}</span>

                      {isLandlord && user?.id === item.authorId && (
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleTogglePin(item)}
                          >
                            {item.isPinned ? 'Bỏ ghim' : 'Ghim thông báo'}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => void handleDelete(item.id)}
                          >
                            Xóa
                          </Button>
                        </div>
                      )}
                    </div>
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
