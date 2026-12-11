import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from './Badge'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import ModalDialog from './ModalDialog'
import Skeleton from './Skeleton'
import { fetchRoomSyncPreview, oneClickPublishRoomApi, RoomSyncPreview } from '../services/syncApi'

interface OneClickSyncModalProps {
  roomId: number | null
  onClose: () => void
  onPublished?: (postId: number) => void
}

const MISSING_LABEL: Record<string, string> = {
  monthlyRent: 'Giá thuê > 0',
  area: 'Diện tích > 0',
  photos: 'Ít nhất 1 ảnh phòng',
}

export default function OneClickSyncModal({ roomId, onClose, onPublished }: OneClickSyncModalProps) {
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<RoomSyncPreview | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [depositAmount, setDepositAmount] = useState('')
  const [minLeaseMonths, setMinLeaseMonths] = useState('')
  const [noticeDays, setNoticeDays] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [successPostId, setSuccessPostId] = useState<number | null>(null)

  useEffect(() => {
    if (!roomId) return
    setLoading(true)
    setError(null)
    setPreview(null)
    setSuccessPostId(null)
    fetchRoomSyncPreview(roomId)
      .then((data) => {
        setPreview(data)
        setTitle(data.suggestedTitle)
        setContent(data.suggestedContent)
      })
      .catch((err: any) => {
        setError(err?.response?.data?.error?.message || 'Không thể tải bản xem trước tin đăng')
      })
      .finally(() => setLoading(false))
  }, [roomId])

  if (!roomId) return null

  async function handlePublish(e: FormEvent, updateExisting: boolean) {
    e.preventDefault()
    if (!preview) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await oneClickPublishRoomApi(preview.roomId, {
        title: title.trim() || preview.suggestedTitle,
        content: content.trim() || preview.suggestedContent,
        depositAmount: depositAmount.trim() !== '' ? Number(depositAmount) : undefined,
        minLeaseMonths: minLeaseMonths.trim() !== '' ? Number(minLeaseMonths) : undefined,
        noticeDays: noticeDays.trim() !== '' ? Number(noticeDays) : undefined,
        updateExisting,
      })
      setSuccessPostId(res.post.id)
      onPublished?.(res.post.id)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể xuất bản tin đăng một chạm')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalDialog isOpen={Boolean(roomId)} onClose={onClose} title="Xem trước & Đăng tin một chạm">
      {loading ? (
        <div className="space-y-3 py-4">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : successPostId ? (
        <div className="space-y-4 py-2">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-medium">
            Đã đồng bộ và xuất bản tin đăng công khai thành công (Mã tin #{successPostId}).
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Link
              to={`/posts/${successPostId}`}
              className="inline-flex items-center rounded-xl bg-[#0F2942] text-white px-4 py-2 text-sm font-semibold"
            >
              Xem bài đăng công khai
            </Link>
            <Button variant="secondary" onClick={onClose}>Đóng</Button>
          </div>
        </div>
      ) : preview ? (
        <form onSubmit={(e) => void handlePublish(e, Boolean(preview.existingActivePost))} className="space-y-4">
          {error && <ErrorMessage message={error} />}

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">
                {preview.houseName} · Phòng {preview.roomNumber}
              </span>
              <Badge
                label={preview.canPublish ? 'Đủ điều kiện đăng' : 'Chưa đủ điều kiện'}
                variant={preview.canPublish ? 'success' : 'warning'}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-600">
              <div>Giá: <strong className="text-slate-900">{preview.price.toLocaleString('vi-VN')} đ/tháng</strong></div>
              <div>Diện tích: <strong className="text-slate-900">{preview.area ?? '—'} m²</strong></div>
              <div>Ảnh phòng: <strong className="text-slate-900">{preview.photoCount} ảnh</strong></div>
            </div>
            <p className="text-xs text-slate-600">Địa chỉ công khai: {preview.location}</p>
            {preview.photoUrls && preview.photoUrls.length > 0 && (
              <div className="pt-1 space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">Ảnh phòng sẽ đồng bộ lên tin đăng:</p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {preview.photoUrls.map((photoUrl, idx) => (
                    <img
                      key={photoUrl}
                      src={photoUrl}
                      alt={`Ảnh đồng bộ ${idx + 1} của phòng ${preview.roomNumber}`}
                      className="h-16 w-20 rounded-lg border border-slate-200 object-cover bg-slate-100 flex-shrink-0"
                    />
                  ))}
                </div>
              </div>
            )}
            <p className="text-[11px] text-emerald-700">
              Chỉ đồng bộ thông tin công khai — không bao giờ chia sẻ CCCD, hợp đồng hoặc dữ liệu khách thuê.
            </p>
          </div>

          {preview.missingFields.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              <strong>Thiếu dữ liệu bắt buộc: </strong>
              {preview.missingFields.map((f) => MISSING_LABEL[f] || f).join(', ')}. Hãy bổ sung ở Quản lý phòng trước khi xuất bản.
            </div>
          )}

          {preview.existingActivePost && (
            <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3 text-xs text-cyan-900">
              <strong>Phát hiện bài đăng đang hoạt động (#{preview.existingActivePost.id}): </strong>
              Để tránh tạo bài trùng, thao tác này sẽ <strong>cập nhật trực tiếp</strong> bài hiện có thay vì tạo mới.
            </div>
          )}

          <div className="form-group">
            <label htmlFor="sync-title" className="label">Tiêu đề tin đăng</label>
            <input
              id="sync-title"
              type="text"
              required
              minLength={5}
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="form-group">
            <label htmlFor="sync-content" className="label">Mô tả công khai</label>
            <textarea
              id="sync-content"
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="sync-deposit" className="label">Tiền đặt cọc (đ, tùy chọn)</label>
              <input
                id="sync-deposit"
                type="number"
                min={0}
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder="VD: 1 tháng cọc"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="sync-min-lease" className="label">Thuê tối thiểu (tháng)</label>
              <input
                id="sync-min-lease"
                type="number"
                min={1}
                max={120}
                value={minLeaseMonths}
                onChange={(e) => setMinLeaseMonths(e.target.value)}
                placeholder="VD: 6"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="sync-notice-days" className="label">Báo trước (ngày)</label>
              <input
                id="sync-notice-days"
                type="number"
                min={0}
                max={365}
                value={noticeDays}
                onChange={(e) => setNoticeDays(e.target.value)}
                placeholder="VD: 30"
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Hủy</Button>
            <Button type="submit" disabled={!preview.canPublish} loading={submitting}>
              {preview.existingActivePost ? 'Cập nhật bài hiện có' : 'Xuất bản 1 chạm'}
            </Button>
          </div>
        </form>
      ) : (
        error && <ErrorMessage message={error} />
      )}
    </ModalDialog>
  )
}
