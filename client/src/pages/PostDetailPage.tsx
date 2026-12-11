import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import ErrorMessage from '../components/ErrorMessage'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import TrueRentTransparencyPanel from '../components/TrueRentTransparencyPanel'
import { ChevronRightIcon, MapPinIcon } from '../components/Icons'
import { useAuth } from '../services/authContext'
import {
  createCommentApi,
  deleteCommentApi,
  fetchCommentsApi,
  fetchPostDetail,
  MarketplacePost,
  PostComment,
  reportPostApi,
  toggleLikeApi,
  toggleSaveApi,
  updateCommentApi,
} from '../services/postApi'
import { submitReferralLeadApi } from '../services/syncApi'
import { startConversationApi } from '../services/chatApi'

const TYPE_LABEL: Record<string, string> = {
  FOR_RENT: 'Cho thuê phòng',
  ROOMMATE: 'Tìm người ở ghép',
  REVIEW: 'Review phòng trọ',
}

export default function PostDetailPage() {
  const { id } = useParams()
  const postId = Number(id)
  const { user } = useAuth()
  const navigate = useNavigate()

  const [post, setPost] = useState<MarketplacePost | null>(null)
  const [comments, setComments] = useState<PostComment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)

  // Comment state
  const [newComment, setNewComment] = useState('')
  const [replyToId, setReplyToId] = useState<number | null>(null)
  const [replyText, setReplyText] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingText, setEditingText] = useState('')
  const [submittingComment, setSubmittingComment] = useState(false)

  // Report modal state (US-082)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('Thông tin không chính xác')
  const [reportSeverity, setReportSeverity] = useState('MEDIUM')
  const [reportDetail, setReportDetail] = useState('')
  const [reportSuccess, setReportSuccess] = useState<string | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)
  const [submittingReport, setSubmittingReport] = useState(false)

  // Referral lead form state (US-099 & US-100)
  const [startingChat, setStartingChat] = useState(false)
  const [leadName, setLeadName] = useState('')
  const [leadContact, setLeadContact] = useState('')
  const [leadNote, setLeadNote] = useState('')
  const [leadSubmitting, setLeadSubmitting] = useState(false)
  const [leadSuccess, setLeadSuccess] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!Number.isInteger(postId) || postId <= 0) {
      setError('Mã bài đăng không hợp lệ')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [detail, cmts] = await Promise.all([fetchPostDetail(postId), fetchCommentsApi(postId)])
      setPost(detail)
      setComments(cmts)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không tìm thấy bài đăng hoặc bài đăng đã bị ẩn.')
    } finally {
      setLoading(false)
    }
  }, [postId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const commentTree = useMemo(() => {
    const roots = comments.filter((c) => !c.parentId)
    const byParent = new Map<number, PostComment[]>()
    for (const c of comments) {
      if (c.parentId) {
        const list = byParent.get(c.parentId) || []
        list.push(c)
        byParent.set(c.parentId, list)
      }
    }
    return { roots, byParent }
  }, [comments])

  async function handleLike() {
    if (!post) return
    if (!user) return navigate('/login')
    try {
      const res = await toggleLikeApi(post.id)
      setPost((p) => (p ? { ...p, isLiked: res.liked, likesCount: res.likesCount } : p))
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể cập nhật lượt thích')
    }
  }

  async function handleSave() {
    if (!post) return
    if (!user) return navigate('/login')
    try {
      const res = await toggleSaveApi(post.id)
      setPost((p) => (p ? { ...p, isSaved: res.saved, savesCount: res.savesCount } : p))
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể cập nhật bài đã lưu')
    }
  }

  async function handleCreateComment(e: FormEvent, parentId?: number | null) {
    e.preventDefault()
    if (!post) return
    if (!user) return navigate('/login')
    const text = (parentId ? replyText : newComment).trim()
    if (!text) return
    setSubmittingComment(true)
    setError(null)
    try {
      const created = await createCommentApi(post.id, text, parentId)
      setComments((prev) => [...prev, created])
      setPost((p) => (p ? { ...p, commentsCount: p.commentsCount + 1 } : p))
      if (parentId) {
        setReplyText('')
        setReplyToId(null)
      } else {
        setNewComment('')
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể gửi bình luận')
    } finally {
      setSubmittingComment(false)
    }
  }

  async function handleSaveEdit(commentId: number) {
    if (!editingText.trim()) return
    try {
      const updated = await updateCommentApi(commentId, editingText.trim())
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)))
      setEditingId(null)
      setEditingText('')
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể cập nhật bình luận')
    }
  }

  async function handleDeleteComment(commentId: number) {
    try {
      const res = await deleteCommentApi(commentId)
      setComments((prev) => prev.filter((c) => c.id !== commentId))
      setPost((p) => (p ? { ...p, commentsCount: res.commentsCount ?? Math.max(0, p.commentsCount - 1) } : p))
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể xóa bình luận')
    }
  }

  async function handleSubmitReport(e: FormEvent) {
    e.preventDefault()
    if (!post) return
    if (!user) return navigate('/login')
    setSubmittingReport(true)
    setReportError(null)
    try {
      await reportPostApi(post.id, reportReason, reportDetail.trim() || undefined, reportSeverity)
      setReportSuccess('Đã ghi nhận báo cáo bài đăng. Cảm ơn bạn đã đóng góp cho cộng đồng TrọMate.')
      setReportDetail('')
    } catch (err: any) {
      setReportError(err?.response?.data?.error?.message || 'Không thể gửi báo cáo')
    } finally {
      setSubmittingReport(false)
    }
  }

  async function handleStartChat() {
    if (!post) return
    if (!user) return navigate('/login')
    setStartingChat(true)
    setError(null)
    try {
      const conv = await startConversationApi(post.id)
      navigate(`/chat?c=${conv.id}`)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể bắt đầu cuộc hội thoại')
    } finally {
      setStartingChat(false)
    }
  }

  async function handleSubmitLead(e: FormEvent) {
    e.preventDefault()
    if (!post?.referralCode) return
    setLeadSubmitting(true)
    setError(null)
    setLeadSuccess(null)
    try {
      await submitReferralLeadApi({
        referralCode: post.referralCode,
        seekerName: leadName.trim(),
        seekerContact: leadContact.trim(),
        note: leadNote.trim() || undefined,
      })
      setLeadSuccess('Đã gửi yêu cầu xem phòng kèm mã giới thiệu tới chủ trọ và CTV.')
      setLeadName('')
      setLeadContact('')
      setLeadNote('')
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể gửi yêu cầu xem phòng')
    } finally {
      setLeadSubmitting(false)
    }
  }

  const photos = post?.photos.length ? post.photos : [{ id: 0, url: '/images/hero-residence.jpg', sortOrder: 0 }]

  return (
    <Layout showSidebar={false}>
      <div className="bg-[#F8FAFC] min-h-screen pb-20">
        <div className="page-container pt-6 space-y-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
            <Link to="/" className="hover:text-[#0F2942]">Trang chủ</Link>
            <ChevronRightIcon className="w-3.5 h-3.5" />
            <Link to="/tim-phong" className="hover:text-[#0F2942]">Tìm phòng</Link>
            <ChevronRightIcon className="w-3.5 h-3.5" />
            <span className="text-slate-900 font-medium line-clamp-1">{post?.title || 'Chi tiết tin đăng'}</span>
          </nav>

          {error && <ErrorMessage message={error} />}

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-4">
                <Skeleton className="h-80 w-full rounded-2xl" />
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-24 w-full" />
              </div>
              <div className="lg:col-span-4">
                <Skeleton className="h-64 w-full rounded-2xl" />
              </div>
            </div>
          ) : !post ? (
            <Card>
              <div className="py-10 text-center space-y-3">
                <p className="text-slate-700 font-semibold">Không tìm thấy bài đăng công khai này.</p>
                <Link to="/tim-phong" className="inline-flex rounded-xl bg-[#0F2942] text-white px-4 py-2 text-sm font-semibold">
                  Quay lại danh sách tìm phòng
                </Link>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
              {/* Main Content */}
              <div className="lg:col-span-8 space-y-6">
                {/* Gallery */}
                <div className="rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-sm">
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img
                      src={photos[activePhotoIdx]?.url || photos[0].url}
                      alt={post.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {photos.length > 1 && (
                    <div className="p-3 flex gap-2 overflow-x-auto border-t border-slate-100">
                      {photos.map((ph, idx) => (
                        <button
                          key={ph.id}
                          type="button"
                          onClick={() => setActivePhotoIdx(idx)}
                          className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 ${
                            idx === activePhotoIdx ? 'border-cyan-600' : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                        >
                          <img src={ph.url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Listing Information */}
                <Card>
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge label={TYPE_LABEL[post.type] || post.type} variant="cyan" />
                      {post.roomType && <Badge label={post.roomType} variant="neutral" />}
                      {post.status !== 'PUBLISHED' && <Badge label={post.status} variant="warning" />}
                      {post.rating && <Badge label={`Đánh giá ${post.rating}/5 ★`} variant="success" />}
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{post.title}</h1>

                    <p className="flex items-center gap-2 text-sm text-slate-600">
                      <MapPinIcon className="w-4 h-4 text-cyan-700 shrink-0" />
                      <span>{post.location}</span>
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-200/80">
                      <div>
                        <p className="text-xs text-slate-500">Giá thuê / tháng</p>
                        <p className="text-lg font-extrabold text-[#0F2942]">
                          {post.price !== null ? `${post.price.toLocaleString('vi-VN')} đ` : 'Không áp dụng'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Diện tích</p>
                        <p className="text-lg font-bold text-slate-900">
                          {post.area !== null ? `${post.area} m²` : 'Chưa cập nhật'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Trạng thái phòng</p>
                        <p className="text-sm font-bold text-emerald-700 mt-1">
                          {post.room
                            ? `${post.room.roomNumber} · ${
                                post.room.status === 'AVAILABLE'
                                  ? 'Còn trống'
                                  : post.room.status === 'OCCUPIED'
                                    ? 'Đang thuê'
                                    : post.room.status === 'MAINTENANCE'
                                      ? 'Đang bảo trì'
                                      : post.room.status
                              }`
                            : 'Tin cộng đồng'}
                        </p>
                      </div>
                    </div>

                    {post.shareScope && (
                      <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3.5 text-sm text-cyan-900">
                        <span className="font-bold">Phạm vi chia sẻ ở ghép: </span>
                        {post.shareScope}
                      </div>
                    )}

                    <div>
                      <h2 className="text-base font-bold text-slate-900 mb-2">Mô tả chi tiết</h2>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{post.content}</p>
                    </div>

                    {post.amenities.length > 0 && (
                      <div>
                        <h2 className="text-base font-bold text-slate-900 mb-2">Tiện ích nổi bật</h2>
                        <div className="flex flex-wrap gap-2">
                          {post.amenities.map((am) => (
                            <span
                              key={am}
                              className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"
                            >
                              {am}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>

                {post.type === 'FOR_RENT' && (
                  <TrueRentTransparencyPanel
                    postId={post.id}
                    postTitle={post.title}
                    onAskAuthor={() => void handleStartChat()}
                  />
                )}

                {/* Comments & Replies (US-090) */}
                <Card title={`Bình luận (${post.commentsCount})`}>
                  <div className="space-y-5">
                    {user ? (
                      <form onSubmit={(e) => void handleCreateComment(e, null)} className="space-y-2.5">
                        <textarea
                          rows={3}
                          value={newComment}
                          onChange={(e) => setNewComment(e.target.value)}
                          placeholder="Đặt câu hỏi về phòng, tiền điện nước hoặc chia sẻ nhận xét..."
                          className="input-field bg-slate-50 focus:bg-white"
                          maxLength={1000}
                          required
                        />
                        <div className="flex justify-end">
                          <Button type="submit" size="sm" loading={submittingComment}>
                            Gửi bình luận
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-600 flex flex-wrap items-center justify-between gap-2">
                        <span>Đăng nhập để bình luận, thích hoặc lưu tin đăng này.</span>
                        <Link to="/login" className="font-semibold text-cyan-700 hover:underline">
                          Đăng nhập ngay
                        </Link>
                      </div>
                    )}

                    <div className="space-y-4">
                      {commentTree.roots.length === 0 ? (
                        <p className="text-sm text-slate-500 text-center py-4">Chưa có bình luận nào.</p>
                      ) : (
                        commentTree.roots.map((cmt) => {
                          const replies = commentTree.byParent.get(cmt.id) || []
                          const isOwn = user?.id === cmt.authorId
                          const canDel = isOwn || user?.id === post.authorId || user?.roles?.includes('ADMIN')
                          return (
                            <div key={cmt.id} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-sm font-bold text-slate-900">{cmt.author.fullName}</span>
                                  <span className="text-xs text-slate-400 ml-2">
                                    {new Date(cmt.createdAt).toLocaleString('vi-VN')}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                  {user && (
                                    <button
                                      type="button"
                                      onClick={() => setReplyToId(replyToId === cmt.id ? null : cmt.id)}
                                      className="font-semibold text-cyan-700 hover:underline"
                                    >
                                      Trả lời
                                    </button>
                                  )}
                                  {isOwn && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingId(cmt.id)
                                        setEditingText(cmt.content)
                                      }}
                                      className="font-semibold text-slate-600 hover:underline"
                                    >
                                      Sửa
                                    </button>
                                  )}
                                  {canDel && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteComment(cmt.id)}
                                      className="font-semibold text-rose-600 hover:underline"
                                    >
                                      Xóa
                                    </button>
                                  )}
                                </div>
                              </div>

                              {editingId === cmt.id ? (
                                <div className="space-y-2">
                                  <textarea
                                    rows={2}
                                    value={editingText}
                                    onChange={(e) => setEditingText(e.target.value)}
                                    className="input-field text-sm"
                                  />
                                  <div className="flex gap-2">
                                    <Button size="sm" onClick={() => void handleSaveEdit(cmt.id)}>Lưu</Button>
                                    <Button size="sm" variant="secondary" onClick={() => setEditingId(null)}>Hủy</Button>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-sm text-slate-700 whitespace-pre-line">{cmt.content}</p>
                              )}

                              {replyToId === cmt.id && (
                                <form onSubmit={(e) => void handleCreateComment(e, cmt.id)} className="pl-4 border-l-2 border-cyan-200 space-y-2">
                                  <input
                                    type="text"
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    placeholder={`Trả lời ${cmt.author.fullName}...`}
                                    className="input-field text-sm"
                                    required
                                  />
                                  <div className="flex gap-2">
                                    <Button type="submit" size="sm" loading={submittingComment}>Gửi trả lời</Button>
                                    <Button type="button" size="sm" variant="secondary" onClick={() => setReplyToId(null)}>Hủy</Button>
                                  </div>
                                </form>
                              )}

                              {replies.length > 0 && (
                                <div className="pl-4 border-l-2 border-slate-200 space-y-2 pt-1">
                                  {replies.map((rep) => (
                                    <div key={rep.id} className="rounded-lg bg-slate-50 p-2.5 text-sm">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-slate-800 text-xs">{rep.author.fullName}</span>
                                        {(user?.id === rep.authorId || user?.id === post.authorId) && (
                                          <button
                                            type="button"
                                            onClick={() => void handleDeleteComment(rep.id)}
                                            className="text-xs text-rose-600 hover:underline"
                                          >
                                            Xóa
                                          </button>
                                        )}
                                      </div>
                                      <p className="text-slate-700 mt-1">{rep.content}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>
                </Card>
              </div>

              {/* Right Sidebar: Author & Actions */}
              <aside className="lg:col-span-4 space-y-5 lg:sticky top-20">
                <Card title="Thông tin người đăng">
                  <div className="space-y-4">
                    <div>
                      <p className="text-base font-bold text-slate-900">{post.author.fullName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Đăng lúc {new Date(post.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>

                    {post.room && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                        <p className="font-bold text-slate-800">{post.room.houseName}</p>
                        <p className="text-slate-600">Phòng: {post.room.roomNumber}</p>
                        <p className="text-slate-600">{post.room.houseAddress}</p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        variant={post.isLiked ? 'primary' : 'secondary'}
                        onClick={() => void handleLike()}
                        className="w-full"
                      >
                        {post.isLiked ? `♥ Đã thích (${post.likesCount})` : `♡ Thích (${post.likesCount})`}
                      </Button>
                      <Button
                        variant={post.isSaved ? 'primary' : 'secondary'}
                        onClick={() => void handleSave()}
                        className="w-full"
                      >
                        {post.isSaved ? '★ Đã lưu' : '☆ Lưu tin'}
                      </Button>
                    </div>

                    {(!user || user.id !== post.authorId) && (
                      <Button
                        onClick={() => void handleStartChat()}
                        loading={startingChat}
                        className="w-full"
                      >
                        Nhắn tin với người đăng
                      </Button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (!user) return navigate('/login')
                        setReportSuccess(null)
                        setReportError(null)
                        setReportOpen(true)
                      }}
                      className="w-full text-center text-xs font-semibold text-slate-500 hover:text-rose-600 py-1.5"
                    >
                      Báo cáo bài đăng vi phạm / đáng nghi
                    </button>
                  </div>
                </Card>

                {post.referralCode && (
                  <Card title="Liên hệ xem phòng (Mã giới thiệu)">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs bg-cyan-50 border border-cyan-200 rounded-lg px-3 py-2">
                        <span className="text-cyan-900 font-medium">Mã giới thiệu CTV</span>
                        <span className="font-mono font-bold text-cyan-800">{post.referralCode}</span>
                      </div>
                      {leadSuccess ? (
                        <p className="text-sm text-emerald-700 font-medium">{leadSuccess}</p>
                      ) : (
                        <form onSubmit={(e) => void handleSubmitLead(e)} className="space-y-2.5">
                          <input
                            type="text"
                            required
                            minLength={2}
                            placeholder="Họ và tên của bạn *"
                            value={leadName}
                            onChange={(e) => setLeadName(e.target.value)}
                            className="input-field text-sm"
                          />
                          <input
                            type="text"
                            required
                            minLength={5}
                            placeholder="Số điện thoại / Zalo liên hệ *"
                            value={leadContact}
                            onChange={(e) => setLeadContact(e.target.value)}
                            className="input-field text-sm"
                          />
                          <textarea
                            rows={2}
                            placeholder="Thời gian muốn xem phòng (tùy chọn)"
                            value={leadNote}
                            onChange={(e) => setLeadNote(e.target.value)}
                            className="input-field text-sm"
                          />
                          <Button type="submit" size="sm" loading={leadSubmitting} className="w-full">
                            Gửi yêu cầu xem phòng
                          </Button>
                        </form>
                      )}
                    </div>
                  </Card>
                )}
              </aside>
            </div>
          )}
        </div>

        {/* Report Modal (US-082) */}
        <ModalDialog isOpen={reportOpen} onClose={() => setReportOpen(false)} title="Báo cáo bài đăng">
          {reportSuccess ? (
            <div className="space-y-4">
              <p className="text-sm text-emerald-700 font-medium">{reportSuccess}</p>
              <Button onClick={() => setReportOpen(false)} className="w-full">Đóng</Button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitReport(e)} className="space-y-4">
              {reportError && <ErrorMessage message={reportError} />}
              <div className="form-group">
                <label htmlFor="report-reason" className="label">Lý do báo cáo *</label>
                <select
                  id="report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="input-field"
                >
                  <option value="Thông tin không chính xác">Thông tin không chính xác</option>
                  <option value="Giá hoặc ảnh không đúng thực tế">Giá hoặc ảnh không đúng thực tế</option>
                  <option value="Phòng đã cho thuê nhưng chưa ẩn">Phòng đã cho thuê nhưng chưa ẩn</option>
                  <option value="Dấu hiệu lừa đảo / spam">Dấu hiệu lừa đảo / spam</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="report-severity" className="label">Mức độ nghiêm trọng</label>
                <select
                  id="report-severity"
                  value={reportSeverity}
                  onChange={(e) => setReportSeverity(e.target.value)}
                  className="input-field"
                >
                  <option value="LOW">Nhẹ</option>
                  <option value="MEDIUM">Trung bình</option>
                  <option value="HIGH">Nghiêm trọng (nghi lừa đảo)</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="report-detail" className="label">Chi tiết thêm (tùy chọn)</label>
                <textarea
                  id="report-detail"
                  rows={3}
                  value={reportDetail}
                  onChange={(e) => setReportDetail(e.target.value)}
                  maxLength={500}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setReportOpen(false)}>Hủy</Button>
                <Button type="submit" variant="danger" loading={submittingReport}>Gửi báo cáo</Button>
              </div>
            </form>
          )}
        </ModalDialog>
      </div>
    </Layout>
  )
}
