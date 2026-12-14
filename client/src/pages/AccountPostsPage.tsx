import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import SocialShareModal from '../components/SocialShareModal'
import { BookmarkIcon, KeyIcon, MapPinIcon, SearchIcon, ShareIcon } from '../components/Icons'
import { useAuth } from '../services/authContext'
import { normalizeFrontendRoles } from '../services/accountCenterApi'
import {
  closePostApi,
  fetchMyPosts,
  fetchSavedPosts,
  hidePostApi,
  MarketplacePost,
  publishPostApi,
  toggleSaveApi,
} from '../services/postApi'
import { dismissUpdateWarningApi, reopenSyncedPostApi } from '../services/syncApi'

const STATUS_META: Record<
  string,
  { label: string; variant: 'neutral' | 'success' | 'warning' | 'error' }
> = {
  DRAFT: { label: 'Bản nháp', variant: 'neutral' },
  PUBLISHED: { label: 'Đang hiển thị', variant: 'success' },
  RENTED: { label: 'Đã cho thuê', variant: 'warning' },
  HIDDEN: { label: 'Đang tạm ẩn', variant: 'warning' },
  CLOSED: { label: 'Đã đóng', variant: 'error' },
}

const MOD_META: Record<string, { label: string; variant: 'success' | 'warning' | 'error' }> = {
  APPROVED: { label: 'Đã duyệt', variant: 'success' },
  PENDING_REVIEW: { label: 'Chờ kiểm duyệt', variant: 'warning' },
  REJECTED: { label: 'Từ chối duyệt', variant: 'error' },
}

export default function AccountPostsPage() {
  const navigate = useNavigate()
  const auth = useAuth()
  const roles = normalizeFrontendRoles(auth.user?.roles)
  const defaultTab =
    auth.activeRole === 'SEEKER' || auth.activeRole === 'TENANT' ? 'saved' : 'mine'

  const [tab, setTab] = useState<'mine' | 'saved'>(defaultTab)
  const [myPosts, setMyPosts] = useState<MarketplacePost[]>([])
  const [savedPosts, setSavedPosts] = useState<MarketplacePost[]>([])
  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<number | null>(null)
  const [sharePostId, setSharePostId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [mine, saved] = await Promise.all([fetchMyPosts(), fetchSavedPosts()])
      // Strictly isolate to user's own authored posts on 'mine'
      setMyPosts(mine.filter((p) => !auth.user || p.authorId === auth.user.id))
      setSavedPosts(saved)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách tin đăng')
    } finally {
      setLoading(false)
    }
  }, [auth.user])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const stats = useMemo(() => {
    let published = 0
    let drafts = 0
    let totalLikes = 0
    let totalSaves = 0
    let totalComments = 0
    for (const p of myPosts) {
      if (p.status === 'PUBLISHED') published += 1
      if (p.status === 'DRAFT') drafts += 1
      totalLikes += p.likesCount || 0
      totalSaves += p.savesCount || 0
      totalComments += p.commentsCount || 0
    }
    return {
      total: myPosts.length,
      published,
      drafts,
      totalInteractions: totalLikes + totalSaves + totalComments,
      totalLikes,
      totalSaves,
      totalComments,
    }
  }, [myPosts])

  const filteredMine = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return myPosts.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false
      if (typeFilter && p.type !== typeFilter) return false
      if (!q) return true
      return (
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        String(p.id) === q
      )
    })
  }, [myPosts, searchText, statusFilter, typeFilter])

  async function runPostAction(id: number, fn: () => Promise<unknown>, okMessage: string) {
    setActingId(id)
    setError(null)
    setNotice(null)
    try {
      await fn()
      setNotice(okMessage)
      await loadData()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Thao tác cập nhật bài đăng thất bại')
    } finally {
      setActingId(null)
    }
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Quản lý tin đăng & Tin đã lưu' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Danh sách & Thống kê tin đăng
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Quản lý toàn bộ tin đăng thuộc tài khoản của bạn, chỉnh sửa qua Wizard 6 bước và theo dõi lượt tương tác thực tế.
            </p>
          </div>
          {auth.activeRole !== 'ADMIN' && roles.some((r) => r !== 'ADMIN') && (
            <Button onClick={() => navigate('/account/post-new')}>
              <span className="inline-flex items-center gap-1.5">
                <KeyIcon className="w-4 h-4" />
                <span>Đăng tin mới (Wizard)</span>
              </span>
            </Button>
          )}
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

        {/* Real Statistics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tổng tin của tôi</p>
            <p className="text-2xl font-extrabold text-[#0F2942] mt-1">{stats.total}</p>
            <p className="text-xs text-slate-500 mt-0.5">Chỉ hiển thị tin chính chủ</p>
          </Card>
          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Đang hiển thị</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.published}</p>
            <p className="text-xs text-slate-500 mt-0.5">{stats.drafts} bản nháp chờ xuất bản</p>
          </Card>
          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tổng tương tác thật</p>
            <p className="text-2xl font-extrabold text-cyan-700 mt-1">{stats.totalInteractions}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {stats.totalLikes} thích · {stats.totalSaves} lưu · {stats.totalComments} bình luận
            </p>
          </Card>
          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tin phòng đã lưu</p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">{savedPosts.length}</p>
            <p className="text-xs text-slate-500 mt-0.5">Danh sách theo dõi cá nhân</p>
          </Card>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('mine')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                tab === 'mine'
                  ? 'bg-[#0F2942] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Tin đăng của tôi ({myPosts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                tab === 'saved'
                  ? 'bg-[#0F2942] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <BookmarkIcon className="w-4 h-4" />
                <span>Tin đã lưu ({savedPosts.length})</span>
              </span>
            </button>
          </div>

          {roles.some((r) => ['LANDLORD', 'COLLABORATOR'].includes(r)) && (
            <Link to="/account/referrals" className="text-xs font-semibold text-cyan-700 hover:underline">
              Quản lý Cộng tác viên & Mã giới thiệu →
            </Link>
          )}
        </div>

        {/* MY POSTS TAB */}
        {tab === 'mine' && (
          <div className="space-y-4">
            {/* Search & Filters */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2 relative">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Tìm tiêu đề, địa chỉ hoặc mã tin..."
                  aria-label="Tìm kiếm tin đăng của tôi"
                  className="input-field pl-9"
                />
              </div>

              <select
                aria-label="Lọc trạng thái tin đăng"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="PUBLISHED">Đang hiển thị</option>
                <option value="DRAFT">Bản nháp</option>
                <option value="RENTED">Đã cho thuê</option>
                <option value="HIDDEN">Đang tạm ẩn</option>
                <option value="CLOSED">Đã đóng</option>
              </select>

              <select
                aria-label="Lọc chuyên mục tin"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="input-field"
              >
                <option value="">Mọi chuyên mục</option>
                <option value="FOR_RENT">Cho thuê phòng</option>
                <option value="ROOMMATE">Tìm ở ghép</option>
                <option value="REVIEW">Review khu trọ</option>
              </select>
            </div>

            {loading ? (
              <div className="space-y-3">
                <Skeleton height={120} width="100%" />
                <Skeleton height={120} width="100%" />
              </div>
            ) : filteredMine.length === 0 ? (
              <Card>
                <EmptyState
                  title="Chưa có tin đăng nào khớp bộ lọc"
                  description="Bấm 'Đăng tin mới (Wizard)' để tạo tin cho thuê, tìm bạn ở ghép hoặc đánh giá khu trọ."
                />
              </Card>
            ) : (
              <div className="space-y-3.5">
                {filteredMine.map((post) => {
                  const st = STATUS_META[post.status] || { label: post.status, variant: 'neutral' as const }
                  const mod = MOD_META[post.moderationStatus] || MOD_META.APPROVED
                  const thumb = post.photos[0]?.url || '/images/hero-residence.jpg'

                  return (
                    <Card key={post.id} className="!p-4 sm:!p-5">
                      <div className="flex flex-col sm:flex-row gap-4">
                        <img
                          src={thumb}
                          alt={post.title}
                          className="w-full sm:w-40 h-32 rounded-xl object-cover border border-slate-200 shrink-0"
                        />

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge label={st.label} variant={st.variant} />
                              <Badge label={mod.label} variant={mod.variant} />
                              {post.referralCode && (
                                <Badge label={`Ref: ${post.referralCode}`} variant="cyan" />
                              )}
                              {post.needsUpdate && (
                                <Badge label="Phòng gốc vừa đổi thông tin" variant="warning" />
                              )}
                            </div>
                            <span className="text-xs text-slate-400">
                              Mã tin #{post.id} · Cập nhật {new Date(post.updatedAt).toLocaleDateString('vi-VN')}
                            </span>
                          </div>

                          <Link
                            to={`/posts/${post.id}`}
                            className="block text-base sm:text-lg font-bold text-slate-900 hover:text-cyan-700 truncate"
                          >
                            {post.title}
                          </Link>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600">
                            {post.price !== null && (
                              <strong className="text-cyan-700">
                                {post.price.toLocaleString('vi-VN')} đ/tháng
                              </strong>
                            )}
                            {post.area !== null && <span>{post.area} m²</span>}
                            <span className="inline-flex items-center gap-1 truncate max-w-xs">
                              <MapPinIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{post.location}</span>
                            </span>
                          </div>

                          {/* Real Engagement Metrics */}
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                            <span>♥ {post.likesCount} lượt thích</span>
                            <span>· ★ {post.savesCount} lượt lưu</span>
                            <span>· 💬 {post.commentsCount} bình luận</span>
                            {post.room && (
                              <span>
                                · Phòng liên kết: <strong>{post.room.houseName} ({post.room.roomNumber})</strong>
                              </span>
                            )}
                          </div>

                          {post.needsUpdate && (
                            <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                              <span>{post.needsUpdateReason || 'Thông tin giá/ảnh của phòng gốc đã thay đổi.'}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  void runPostAction(
                                    post.id,
                                    () => dismissUpdateWarningApi(post.id),
                                    'Đã xác nhận giữ nội dung bài đăng hiện tại.'
                                  )
                                }
                                className="font-bold underline"
                              >
                                Đã kiểm tra
                              </button>
                            </div>
                          )}

                          {/* Action Buttons */}
                          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => navigate(`/account/posts/${post.id}/edit`)}
                            >
                              Chỉnh sửa (Wizard)
                            </Button>

                            {(post.status === 'DRAFT' || post.status === 'HIDDEN') && !post.roomId && (
                              <Button
                                size="sm"
                                variant="primary"
                                loading={actingId === post.id}
                                onClick={() =>
                                  void runPostAction(
                                    post.id,
                                    () => publishPostApi(post.id),
                                    'Đã xuất bản tin đăng.'
                                  )
                                }
                              >
                                Xuất bản
                              </Button>
                            )}

                            {(post.status === 'RENTED' || (post.status === 'HIDDEN' && post.roomId)) && (
                              <Button
                                size="sm"
                                variant="primary"
                                loading={actingId === post.id}
                                onClick={() =>
                                  void runPostAction(
                                    post.id,
                                    () => reopenSyncedPostApi(post.id, true, true),
                                    'Đã đồng bộ từ phòng trống và mở lại bài đăng.'
                                  )
                                }
                              >
                                Mở lại từ phòng trống
                              </Button>
                            )}

                            {post.status === 'PUBLISHED' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setSharePostId(post.id)}
                                >
                                  <span className="inline-flex items-center gap-1">
                                    <ShareIcon className="w-3.5 h-3.5 text-cyan-700" />
                                    <span>Chia sẻ (FB / Zalo)</span>
                                  </span>
                                </Button>

                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={actingId === post.id}
                                  onClick={() =>
                                    void runPostAction(
                                      post.id,
                                      () => hidePostApi(post.id),
                                      'Đã tạm ẩn bài đăng khỏi bảng tin công khai.'
                                    )
                                  }
                                >
                                  Ẩn tin
                                </Button>
                              </>
                            )}

                            {post.status !== 'CLOSED' && (
                              <Button
                                size="sm"
                                variant="danger"
                                loading={actingId === post.id}
                                onClick={() =>
                                  void runPostAction(
                                    post.id,
                                    () => closePostApi(post.id),
                                    'Đã đóng tin đăng.'
                                  )
                                }
                              >
                                Đóng tin
                              </Button>
                            )}

                            <Link
                              to={`/posts/${post.id}`}
                              className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-semibold text-cyan-700 hover:bg-cyan-50"
                            >
                              Xem chi tiết →
                            </Link>
                          </div>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* SAVED POSTS TAB */}
        {tab === 'saved' && (
          <div className="space-y-3.5">
            {loading ? (
              <Skeleton height={120} width="100%" />
            ) : savedPosts.length === 0 ? (
              <Card>
                <EmptyState
                  title="Bạn chưa lưu tin phòng nào"
                  description="Khi duyệt phòng tại trang Tìm phòng, hãy bấm nút 'Lưu tin' để theo dõi nhanh tại đây."
                />
              </Card>
            ) : (
              savedPosts.map((post) => (
                <Card key={post.id} className="!p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <Link
                        to={`/posts/${post.id}`}
                        className="text-base font-bold text-slate-900 hover:text-cyan-700 block truncate"
                      >
                        {post.title}
                      </Link>
                      <p className="text-xs text-slate-600">
                        {post.price !== null ? `${post.price.toLocaleString('vi-VN')} đ/tháng · ` : ''}
                        {post.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/posts/${post.id}`}
                        className="rounded-xl bg-[#0F2942] text-white px-3 py-1.5 text-xs font-semibold"
                      >
                        Mở tin
                      </Link>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={actingId === post.id}
                        onClick={() =>
                          void runPostAction(
                            post.id,
                            () => toggleSaveApi(post.id),
                            'Đã bỏ lưu tin đăng.'
                          )
                        }
                      >
                        Bỏ lưu
                      </Button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}
      </div>

      <SocialShareModal
        postId={sharePostId}
        isOpen={sharePostId !== null}
        onClose={() => setSharePostId(null)}
      />
    </Layout>
  )
}
