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
import CtvPartnershipsTab from '../components/CtvPartnershipsTab'
import { useAuth } from '../services/authContext'
import {
  dismissUpdateWarningApi,
  oneClickPublishRoomApi,
  reopenSyncedPostApi,
} from '../services/syncApi'
import {
  closePostApi,
  createPostApi,
  EligibleRoomOption,
  fetchEligibleRooms,
  fetchMyPosts,
  fetchSavedPosts,
  hidePostApi,
  MarketplacePost,
  moderatePostApi,
  PostType,
  publishPostApi,
  toggleSaveApi,
  updatePostApi,
} from '../services/postApi'

const STATUS_BADGE: Record<string, { label: string; variant: 'neutral' | 'success' | 'warning' | 'error' }> = {
  DRAFT: { label: 'Bản nháp (DRAFT)', variant: 'neutral' },
  PUBLISHED: { label: 'Đang hiển thị (PUBLISHED)', variant: 'success' },
  RENTED: { label: 'Đã cho thuê (RENTED)', variant: 'warning' },
  HIDDEN: { label: 'Đã ẩn (HIDDEN)', variant: 'warning' },
  CLOSED: { label: 'Đã đóng (CLOSED)', variant: 'error' },
}

const MOD_BADGE: Record<string, { label: string; variant: 'success' | 'warning' | 'error' }> = {
  APPROVED: { label: 'Đã duyệt', variant: 'success' },
  PENDING_REVIEW: { label: 'Chờ kiểm duyệt', variant: 'warning' },
  REJECTED: { label: 'Bị từ chối', variant: 'error' },
}

export default function MarketplaceManagePage() {
  const { user } = useAuth()
  const rawRoles = user?.roles as string[] | string | undefined
  const roles = Array.isArray(rawRoles)
    ? rawRoles
    : typeof rawRoles === 'string'
      ? rawRoles.split(',').map((r) => r.trim()).filter(Boolean)
      : []
  const canPostForRent = roles.some((r) => ['LANDLORD', 'COLLABORATOR', 'CTV', 'ADMIN'].includes(r))
  const isLandlord = roles.includes('LANDLORD') || roles.includes('ADMIN')
  const isAdmin = roles.includes('ADMIN')

  const [activeTab, setActiveTab] = useState<'mine' | 'saved' | 'ctv'>('mine')
  const [myPosts, setMyPosts] = useState<MarketplacePost[]>([])
  const [savedPosts, setSavedPosts] = useState<MarketplacePost[]>([])
  const [eligibleRooms, setEligibleRooms] = useState<EligibleRoomOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<MarketplacePost | null>(null)
  const [postType, setPostType] = useState<PostType>(canPostForRent ? 'FOR_RENT' : 'ROOMMATE')
  const [roomId, setRoomId] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [price, setPrice] = useState('')
  const [depositAmount, setDepositAmount] = useState('')
  const [minLeaseMonths, setMinLeaseMonths] = useState('')
  const [noticeDays, setNoticeDays] = useState('')
  const [area, setArea] = useState('')
  const [location, setLocation] = useState('')
  const [roomType, setRoomType] = useState('Studio')
  const [amenitiesText, setAmenitiesText] = useState('Máy lạnh, Wi-Fi, Chỗ để xe')
  const [photoUrlsText, setPhotoUrlsText] = useState('/images/cat-mini-apt.jpg')
  const [shareScope, setShareScope] = useState('')
  const [rating, setRating] = useState('5')
  const [saving, setSaving] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [mine, saved, rooms] = await Promise.all([
        fetchMyPosts(),
        fetchSavedPosts(),
        canPostForRent ? fetchEligibleRooms() : Promise.resolve([]),
      ])
      setMyPosts(mine)
      setSavedPosts(saved)
      setEligibleRooms(rooms)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải dữ liệu Marketplace')
    } finally {
      setLoading(false)
    }
  }, [canPostForRent])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  function openCreateModal() {
    setEditingPost(null)
    setPostType(canPostForRent ? 'FOR_RENT' : 'ROOMMATE')
    setRoomId('')
    setTitle('')
    setContent('')
    setPrice('')
    setDepositAmount('')
    setMinLeaseMonths('')
    setNoticeDays('')
    setArea('')
    setLocation('')
    setRoomType('Studio')
    setAmenitiesText('Máy lạnh, Wi-Fi')
    setPhotoUrlsText('/images/cat-mini-apt.jpg')
    setShareScope('')
    setRating('5')
    setError(null)
    setFormOpen(true)
  }

  function openEditModal(post: MarketplacePost) {
    setEditingPost(post)
    setPostType(post.type)
    setRoomId(post.roomId ? String(post.roomId) : '')
    setTitle(post.title)
    setContent(post.content)
    setPrice(post.price !== null ? String(post.price) : '')
    setDepositAmount(post.depositAmount !== null && post.depositAmount !== undefined ? String(post.depositAmount) : '')
    setMinLeaseMonths(post.minLeaseMonths !== null && post.minLeaseMonths !== undefined ? String(post.minLeaseMonths) : '')
    setNoticeDays(post.noticeDays !== null && post.noticeDays !== undefined ? String(post.noticeDays) : '')
    setArea(post.area !== null ? String(post.area) : '')
    setLocation(post.location)
    setRoomType(post.roomType || '')
    setAmenitiesText(post.amenities.join(', '))
    setPhotoUrlsText(post.photos.map((p) => p.url).join('\n'))
    setShareScope(post.shareScope || '')
    setRating(post.rating ? String(post.rating) : '5')
    setError(null)
    setFormOpen(true)
  }

  function handleRoomSelect(selectedId: string) {
    setRoomId(selectedId)
    const found = eligibleRooms.find((r) => String(r.id) === selectedId)
    if (found) {
      setPrice(String(found.monthlyRent))
      if (found.area) setArea(String(found.area))
      setLocation(found.houseAddress)
      if (found.photoUrls && found.photoUrls.length > 0) {
        setPhotoUrlsText(found.photoUrls.join('\n'))
      }
      if (!title.trim()) {
        setTitle(`Cho thuê phòng ${found.roomNumber} - ${found.houseName}`)
      }
    }
  }

  async function handleSubmitPost(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const photos = photoUrlsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      const amenities = amenitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      const payload: Record<string, unknown> = {
        type: postType,
        title: title.trim(),
        content: content.trim(),
        location: location.trim(),
        price: price !== '' ? Number(price) : null,
        area: area !== '' ? Number(area) : null,
        roomType: roomType || null,
        amenities,
        photos,
      }
      if (postType === 'FOR_RENT') {
        payload.depositAmount = depositAmount !== '' ? Number(depositAmount) : null
        payload.minLeaseMonths = minLeaseMonths !== '' ? Number(minLeaseMonths) : null
        payload.noticeDays = noticeDays !== '' ? Number(noticeDays) : null
        if (roomId && !editingPost) {
          payload.roomId = Number(roomId)
        }
      }
      if (postType === 'ROOMMATE') {
        payload.shareScope = shareScope.trim()
      }
      if (postType === 'REVIEW') {
        payload.rating = Number(rating)
      }

      if (editingPost) {
        await updatePostApi(editingPost.id, payload)
        setNotice('Đã cập nhật bài đăng (giữ nguyên trạng thái kiểm duyệt).')
      } else {
        await createPostApi(payload)
        setNotice('Đã tạo bài đăng mới ở trạng thái DRAFT. Bạn có thể bấm "Xuất bản" để công khai.')
      }
      setFormOpen(false)
      await loadAll()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể lưu bài đăng')
    } finally {
      setSaving(false)
    }
  }

  async function runAction(action: () => Promise<unknown>, successMsg: string) {
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice(successMsg)
      await loadAll()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Thao tác thất bại')
    }
  }

  return (
    <Layout>
      <div className="p-6 sm:p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Marketplace & Tin đăng</h1>
            <p className="text-sm text-slate-600 mt-1">
              Tạo bài cho thuê phòng, tìm người ở ghép, review phòng trọ và quản lý bài đã lưu của bạn.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/tim-phong"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Xem bảng tin công khai
            </Link>
            <Button onClick={openCreateModal}>+ Tạo bài đăng mới</Button>
          </div>
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
            {notice}
          </div>
        )}

        {/* Tabs */}
        <div role="tablist" className="flex gap-2 border-b border-slate-200">
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'mine'}
            onClick={() => setActiveTab('mine')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'mine'
                ? 'border-[#0F2942] text-[#0F2942]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Bài đăng của tôi ({myPosts.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'saved'}
            onClick={() => setActiveTab('saved')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'saved'
                ? 'border-[#0F2942] text-[#0F2942]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Bài đã lưu ({savedPosts.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'ctv'}
            onClick={() => setActiveTab('ctv')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'ctv'
                ? 'border-[#0F2942] text-[#0F2942]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Đối tác CTV & Giới thiệu
          </button>
        </div>

        {activeTab === 'ctv' ? (
          <CtvPartnershipsTab isLandlord={isLandlord} onPostCreated={() => void loadAll()} />
        ) : loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : activeTab === 'mine' ? (
          myPosts.length === 0 ? (
            <Card>
              <EmptyState
                title="Bạn chưa có bài đăng nào"
                description="Tạo bài đăng phòng cho thuê, tìm người ở ghép hoặc chia sẻ đánh giá phòng trọ để bắt đầu."
                action={<Button onClick={openCreateModal}>Tạo bài đăng đầu tiên</Button>}
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {myPosts.map((post) => {
                const st = STATUS_BADGE[post.status] || { label: post.status, variant: 'neutral' as const }
                const mod = MOD_BADGE[post.moderationStatus] || { label: post.moderationStatus, variant: 'warning' as const }
                return (
                  <Card key={post.id}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge label={post.type} variant="cyan" />
                          <Badge label={st.label} variant={st.variant} />
                          <Badge label={mod.label} variant={mod.variant} />
                          {post.needsUpdate && <Badge label="Cần cập nhật (needs_update)" variant="warning" />}
                          {post.referralCode && <Badge label={`Ref: ${post.referralCode}`} variant="info" />}
                        </div>
                        {post.needsUpdate && (
                          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              <strong>Phòng nguồn vừa thay đổi: </strong>
                              {post.needsUpdateReason || 'Giá hoặc ảnh phòng vừa cập nhật.'}
                            </span>
                            <div className="flex gap-1.5">
                              {post.roomId && (
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    void runAction(
                                      () => oneClickPublishRoomApi(post.roomId!, { updateExisting: true }),
                                      'Đã đồng bộ giá & thông tin mới nhất từ phòng nguồn.'
                                    )
                                  }
                                >
                                  Cập nhật từ phòng
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  void runAction(() => dismissUpdateWarningApi(post.id), 'Đã bỏ qua cảnh báo cập nhật.')
                                }
                              >
                                Bỏ qua
                              </Button>
                            </div>
                          </div>
                        )}
                        <Link
                          to={`/posts/${post.id}`}
                          className="block text-base font-bold text-slate-900 hover:text-cyan-700"
                        >
                          {post.title}
                        </Link>
                        <p className="text-xs text-slate-600">
                          {post.price !== null ? `${post.price.toLocaleString('vi-VN')} đ/tháng · ` : ''}
                          {post.location}
                          {post.room ? ` · Phòng ${post.room.roomNumber} (${post.room.status})` : ''}
                        </p>
                        <p className="text-xs text-slate-500">
                          ♡ {post.likesCount} thích · ★ {post.savesCount} lưu · 💬 {post.commentsCount} bình luận · Cập nhật{' '}
                          {new Date(post.updatedAt).toLocaleString('vi-VN')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button size="sm" variant="secondary" onClick={() => openEditModal(post)}>
                          Sửa
                        </Button>
                        {(post.status === 'DRAFT' || post.status === 'HIDDEN') && (
                          <Button
                            size="sm"
                            onClick={() => void runAction(() => publishPostApi(post.id), 'Đã xuất bản bài đăng lên bảng tin công khai.')}
                          >
                            Xuất bản
                          </Button>
                        )}
                        {post.roomId && post.status === 'RENTED' && (
                          <Button
                            size="sm"
                            onClick={() =>
                              void runAction(
                                () => reopenSyncedPostApi(post.id, true, true),
                                'Đã xác nhận xem trước và mở lại bài đăng (có ghi AuditLog).'
                              )
                            }
                          >
                            Mở lại bài đăng
                          </Button>
                        )}
                        {post.status === 'PUBLISHED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void runAction(() => hidePostApi(post.id), 'Đã ẩn bài đăng khỏi bảng tin công khai.')}
                          >
                            Ẩn bài
                          </Button>
                        )}
                        {post.status !== 'CLOSED' && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => void runAction(() => closePostApi(post.id), 'Đã đóng bài đăng.')}
                          >
                            Đóng bài
                          </Button>
                        )}
                        {isAdmin && post.moderationStatus === 'PENDING_REVIEW' && (
                          <Button
                            size="sm"
                            onClick={() => void runAction(() => moderatePostApi(post.id, 'APPROVED'), 'Đã duyệt bài đăng.')}
                          >
                            Duyệt
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )
        ) : savedPosts.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có bài đăng nào được lưu"
              description="Khi xem bảng tin tìm phòng, bấm 'Lưu tin' để lưu lại các phòng trọ bạn quan tâm (chỉ riêng bạn thấy danh sách này)."
              action={
                <Link
                  to="/tim-phong"
                  className="inline-flex rounded-xl bg-[#0F2942] text-white px-4 py-2 text-sm font-semibold"
                >
                  Khám phá phòng trọ
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {savedPosts.map((post) => (
              <Card key={post.id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Link to={`/posts/${post.id}`} className="text-base font-bold text-slate-900 hover:text-cyan-700">
                      {post.title}
                    </Link>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {post.price !== null ? `${post.price.toLocaleString('vi-VN')} đ/tháng · ` : ''}
                      {post.location}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/posts/${post.id}`}
                      className="rounded-lg bg-[#0F2942] text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      Xem chi tiết
                    </Link>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void runAction(() => toggleSaveApi(post.id), 'Đã bỏ lưu bài đăng.')}
                    >
                      Bỏ lưu
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Create / Edit Post Modal */}
        <ModalDialog
          isOpen={formOpen}
          onClose={() => setFormOpen(false)}
          title={editingPost ? 'Chỉnh sửa bài đăng' : 'Tạo bài đăng Marketplace mới'}
        >
          <form onSubmit={(e) => void handleSubmitPost(e)} className="space-y-4">
            {!editingPost && (
              <div className="form-group">
                <label htmlFor="post-type" className="label">Loại bài đăng *</label>
                <select
                  id="post-type"
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as PostType)}
                  className="input-field"
                >
                  {canPostForRent && <option value="FOR_RENT">Cho thuê phòng (FOR_RENT)</option>}
                  <option value="ROOMMATE">Tìm người ở ghép (ROOMMATE)</option>
                  <option value="REVIEW">Review phòng trọ (REVIEW)</option>
                </select>
              </div>
            )}

            {!editingPost && postType === 'FOR_RENT' && eligibleRooms.length > 0 && (
              <div className="form-group">
                <label htmlFor="post-room" className="label">Liên kết phòng trống (tùy chọn — tự đồng bộ trạng thái)</label>
                <select
                  id="post-room"
                  value={roomId}
                  onChange={(e) => handleRoomSelect(e.target.value)}
                  className="input-field"
                >
                  <option value="">-- Không liên kết phòng cụ thể --</option>
                  {eligibleRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.houseName} · Phòng {r.roomNumber} ({r.monthlyRent.toLocaleString('vi-VN')} đ)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="post-title" className="label">Tiêu đề bài đăng *</label>
              <input
                id="post-title"
                type="text"
                required
                minLength={5}
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Cho thuê phòng Studio mới xây Quận 7 có ban công"
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="form-group">
                <label htmlFor="post-price" className="label">
                  Giá thuê / tháng (đ) {postType === 'FOR_RENT' ? '*' : ''}
                </label>
                <input
                  id="post-price"
                  type="number"
                  min={0}
                  required={postType === 'FOR_RENT'}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="form-group">
                <label htmlFor="post-area" className="label">Diện tích (m²)</label>
                <input
                  id="post-area"
                  type="number"
                  min={0}
                  step="0.5"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="form-group">
                <label htmlFor="post-room-type" className="label">Loại phòng</label>
                <select
                  id="post-room-type"
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                  className="input-field"
                >
                  <option value="Phòng đơn">Phòng đơn</option>
                  <option value="Studio">Studio</option>
                  <option value="Căn hộ mini">Căn hộ mini</option>
                  <option value="Phòng ở ghép">Phòng ở ghép</option>
                </select>
              </div>
            </div>

            {postType === 'FOR_RENT' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="form-group">
                  <label htmlFor="post-deposit" className="label">Tiền đặt cọc (đ, tùy chọn)</label>
                  <input
                    id="post-deposit"
                    type="number"
                    min={0}
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    placeholder="Để trống nếu thỏa thuận"
                    className="input-field bg-white"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="post-min-lease" className="label">Thuê tối thiểu (tháng)</label>
                  <input
                    id="post-min-lease"
                    type="number"
                    min={1}
                    max={120}
                    value={minLeaseMonths}
                    onChange={(e) => setMinLeaseMonths(e.target.value)}
                    placeholder="VD: 6 hoặc 12"
                    className="input-field bg-white"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="post-notice-days" className="label">Báo trước trả phòng (ngày)</label>
                  <input
                    id="post-notice-days"
                    type="number"
                    min={0}
                    max={365}
                    value={noticeDays}
                    onChange={(e) => setNoticeDays(e.target.value)}
                    placeholder="VD: 30"
                    className="input-field bg-white"
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="post-location" className="label">Vị trí / Địa chỉ *</label>
              <input
                id="post-location"
                type="text"
                required
                maxLength={255}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ví dụ: 123 Nguyễn Văn Linh, Quận 7, TP.HCM"
                className="input-field"
              />
            </div>

            {postType === 'ROOMMATE' && (
              <div className="form-group">
                <label htmlFor="post-share-scope" className="label">Phạm vi chia sẻ phòng / chi phí *</label>
                <input
                  id="post-share-scope"
                  type="text"
                  required
                  minLength={3}
                  maxLength={255}
                  value={shareScope}
                  onChange={(e) => setShareScope(e.target.value)}
                  placeholder="Ví dụ: Chia đôi tiền phòng & điện nước theo đầu người"
                  className="input-field"
                />
              </div>
            )}

            {postType === 'REVIEW' && (
              <div className="form-group">
                <label htmlFor="post-rating" className="label">Đánh giá (1–5 sao) *</label>
                <select
                  id="post-rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="input-field"
                >
                  <option value="5">5 sao — Rất hài lòng</option>
                  <option value="4">4 sao — Tốt</option>
                  <option value="3">3 sao — Bình thường</option>
                  <option value="2">2 sao — Chưa tốt</option>
                  <option value="1">1 sao — Không hài lòng</option>
                </select>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="post-content" className="label">Nội dung chi tiết *</label>
              <textarea
                id="post-content"
                rows={4}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Mô tả chi tiết phòng, chi phí điện nước, quy định giờ giấc..."
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="form-group">
                <label htmlFor="post-amenities" className="label">Tiện ích (ngăn cách bởi dấu phẩy)</label>
                <input
                  id="post-amenities"
                  type="text"
                  value={amenitiesText}
                  onChange={(e) => setAmenitiesText(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="form-group">
                <label htmlFor="post-photos" className="label">URL ảnh (mỗi dòng 1 ảnh)</label>
                <textarea
                  id="post-photos"
                  rows={2}
                  value={photoUrlsText}
                  onChange={(e) => setPhotoUrlsText(e.target.value)}
                  className="input-field font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" loading={saving}>
                {editingPost ? 'Lưu thay đổi' : 'Lưu bản nháp (DRAFT)'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      </div>
    </Layout>
  )
}
