import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import DistrictDiscoverySection from '../components/DistrictDiscoverySection'
import ErrorMessage from '../components/ErrorMessage'
import ListingCard from '../components/ListingCard'
import ListingLocationMap from '../components/ListingLocationMap'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import TrueRentTransparencyPanel from '../components/TrueRentTransparencyPanel'
import TrustPassportPanel from '../components/TrustPassportPanel'
import TrueRentCompareTray from '../components/TrueRentCompareTray'
import { MAX_COMPARE_ROOMS, useCompareRooms } from '../services/compareStore'
import {
  BookmarkIcon,
  BuildingIcon,
  ChatBubbleIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FlagIcon,
  MapPinIcon,
  PhotoIcon,
  ReceiptIcon,
  ShareIcon,
  ShieldCheckIcon,
} from '../components/Icons'
import { useAuth } from '../services/authContext'
import {
  createCommentApi,
  deleteCommentApi,
  fetchCommentsApi,
  fetchPostDetail,
  fetchRelatedPostsApi,
  MarketplacePost,
  PostComment,
  RelatedPostsResponse,
  reportPostApi,
  toggleLikeApi,
  toggleSaveApi,
  updateCommentApi,
} from '../services/postApi'
import { submitReferralLeadApi } from '../services/syncApi'
import { startConversationApi } from '../services/chatApi'
import { createAppointmentApi } from '../services/appointmentApi'

// Gợi ý mặc định lịch hẹn vào 10:00 sáng ngày mai (định dạng YYYY-MM-DDTHH:mm cho input datetime-local)
function getDefaultAppointmentDateTime(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  tomorrow.setHours(10, 0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T${pad(tomorrow.getHours())}:${pad(tomorrow.getMinutes())}`
}

const TYPE_LABEL: Record<string, string> = {
  FOR_RENT: 'Cho thuê phòng',
  ROOMMATE: 'Tìm người ở ghép',
  REVIEW: 'Review phòng trọ',
}

const ROLE_LABEL: Record<string, string> = {
  LANDLORD: 'Chủ nhà',
  CTV: 'Cộng tác viên',
  TENANT: 'Khách thuê',
  SEEKER: 'Thành viên',
  ADMIN: 'Quản trị viên',
}

function getInitials(name: string): string {
  const parts = (name || 'TM')
    .replace(/\[DEMO\]/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'TM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function PostDetailPage() {
  const { id } = useParams()
  const postId = Number(id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const { items: compareItems, isSelected: isInCompare, toggle: toggleCompare } = useCompareRooms()

  const [post, setPost] = useState<MarketplacePost | null>(null)
  const [comments, setComments] = useState<PostComment[]>([])
  const [related, setRelated] = useState<RelatedPostsResponse>({
    areaName: null,
    sameArea: [],
    similarPrice: [],
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [shareNotice, setShareNotice] = useState<string | null>(null)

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

  // State cho Modal Đặt lịch hẹn xem phòng (Chức năng Full-Stack — Hoàng Minh Triều)
  const [apptOpen, setApptOpen] = useState(false)
  const [apptDateTime, setApptDateTime] = useState(getDefaultAppointmentDateTime)
  const [apptPhone, setApptPhone] = useState('')
  const [apptNote, setApptNote] = useState('')
  const [apptSubmitting, setApptSubmitting] = useState(false)
  const [apptError, setApptError] = useState<string | null>(null)
  const [apptSuccess, setApptSuccess] = useState<string | null>(null)

  const handleOpenBookingModal = () => {
    if (!user) {
      navigate('/login')
      return
    }
    setApptError(null)
    setApptSuccess(null)
    setApptDateTime(getDefaultAppointmentDateTime())
    setApptOpen(true)
  }

  const handleSubmitAppointment = async (e: FormEvent) => {
    e.preventDefault()
    if (!post) return
    setApptError(null)
    setApptSuccess(null)
    const parsed = new Date(apptDateTime)
    if (Number.isNaN(parsed.getTime())) {
      setApptError('Vui lòng chọn ngày và giờ hẹn hợp lệ.')
      return
    }
    setApptSubmitting(true)
    try {
      await createAppointmentApi({
        postId: post.id,
        scheduledAt: parsed.toISOString(),
        contactPhone: apptPhone.trim(),
        note: apptNote.trim() || undefined,
      })
      setApptSuccess('Đã gửi yêu cầu đặt lịch hẹn xem phòng thành công!')
      setApptNote('')
    } catch (err: any) {
      setApptError(err?.response?.data?.error?.message || 'Không thể đặt lịch hẹn xem phòng.')
    } finally {
      setApptSubmitting(false)
    }
  }

  const loadData = useCallback(async () => {
    if (!Number.isInteger(postId) || postId <= 0) {
      setError('Mã bài đăng không hợp lệ')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    setActivePhotoIdx(0)
    try {
      const [detail, cmts, rel] = await Promise.all([
        fetchPostDetail(postId),
        fetchCommentsApi(postId),
        fetchRelatedPostsApi(postId).catch(() => ({ areaName: null, sameArea: [], similarPrice: [] })),
      ])
      setPost(detail)
      setComments(cmts)
      setRelated(rel)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không tìm thấy bài đăng hoặc bài đăng đã bị ẩn.')
    } finally {
      setLoading(false)
    }
  }, [postId])

  useEffect(() => {
    window.scrollTo?.({ top: 0, behavior: 'smooth' })
    void loadData()
  }, [loadData])

  const photos = useMemo(
    () => (post?.photos.length ? post.photos : [{ id: 0, url: '/images/hero-residence.jpg', sortOrder: 0 }]),
    [post]
  )

  const stepPhoto = useCallback(
    (delta: number) => {
      setActivePhotoIdx((prev) => (prev + delta + photos.length) % photos.length)
    },
    [photos.length]
  )

  // Keyboard navigation inside Lightbox
  useEffect(() => {
    if (!lightboxOpen) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setLightboxOpen(false)
      else if (e.key === 'ArrowRight') stepPhoto(1)
      else if (e.key === 'ArrowLeft') stepPhoto(-1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxOpen, stepPhoto])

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

  async function handleShare() {
    if (!post) return
    const shareUrl = window.location.href
    let copied = false
    try {
      if (navigator?.clipboard?.writeText) {
        await Promise.race([
          navigator.clipboard.writeText(shareUrl),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 600)),
        ])
        copied = true
      }
    } catch {
      copied = false
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea')
        ta.value = shareUrl
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        copied = document.execCommand('copy')
        document.body.removeChild(ta)
      } catch {
        copied = false
      }
    }
    setShareNotice(
      copied
        ? 'Đã sao chép liên kết tin đăng vào bộ nhớ tạm.'
        : `Liên kết chia sẻ: ${shareUrl}`
    )
    setTimeout(() => setShareNotice(null), 4500)
  }

  async function handleRelatedToggleSave(relatedPostId: number) {
    if (!user) return navigate('/login')
    try {
      const res = await toggleSaveApi(relatedPostId)
      setRelated((prev) => ({
        ...prev,
        sameArea: prev.sameArea.map((p) =>
          p.id === relatedPostId ? { ...p, isSaved: res.saved, savesCount: res.savesCount } : p
        ),
        similarPrice: prev.similarPrice.map((p) =>
          p.id === relatedPostId ? { ...p, isSaved: res.saved, savesCount: res.savesCount } : p
        ),
      }))
    } catch {
      // ignore transient error
    }
  }

  async function handleRelatedToggleLike(relatedPostId: number) {
    if (!user) return navigate('/login')
    try {
      const res = await toggleLikeApi(relatedPostId)
      setRelated((prev) => ({
        ...prev,
        sameArea: prev.sameArea.map((p) =>
          p.id === relatedPostId ? { ...p, isLiked: res.liked, likesCount: res.likesCount } : p
        ),
        similarPrice: prev.similarPrice.map((p) =>
          p.id === relatedPostId ? { ...p, isLiked: res.liked, likesCount: res.likesCount } : p
        ),
      }))
    } catch {
      // ignore transient error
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

  const areaBreadcrumb = post?.detectedArea || related.areaName || null
  const primaryRole = post?.author.roles?.[0] ? ROLE_LABEL[post.author.roles[0]] || 'Người đăng' : 'Người đăng'
  const isAvailable = !post?.room || post.room.status === 'AVAILABLE'

  return (
    <Layout showSidebar={false}>
      <div className="bg-[#F8FAFC] min-h-screen pb-28 lg:pb-20">
        <div className="page-container pt-6 space-y-6">
          {/* Location Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <Link to="/" className="hover:text-[#0F2942] font-medium">
              Trang chủ
            </Link>
            <ChevronRightIcon className="w-3.5 h-3.5 shrink-0" />
            <Link to="/tim-phong" className="hover:text-[#0F2942] font-medium">
              Tìm phòng TP.HCM
            </Link>
            {areaBreadcrumb && (
              <>
                <ChevronRightIcon className="w-3.5 h-3.5 shrink-0" />
                <Link
                  to={`/tim-phong?region=${encodeURIComponent(areaBreadcrumb)}`}
                  className="hover:text-cyan-700 font-semibold text-slate-700"
                >
                  {areaBreadcrumb}
                </Link>
              </>
            )}
            {post?.roomType && (
              <>
                <ChevronRightIcon className="w-3.5 h-3.5 shrink-0" />
                <Link
                  to={`/tim-phong?type=${encodeURIComponent(post.roomType)}${
                    areaBreadcrumb ? `&region=${encodeURIComponent(areaBreadcrumb)}` : ''
                  }`}
                  className="hover:text-cyan-700 font-medium"
                >
                  {post.roomType}
                </Link>
              </>
            )}
            <ChevronRightIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="text-slate-900 font-medium line-clamp-1 max-w-[260px] sm:max-w-md">
              {post?.title || 'Chi tiết tin đăng'}
            </span>
          </nav>

          {error && <ErrorMessage message={error} />}

          {shareNotice && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800 flex items-center justify-between"
            >
              <span>{shareNotice}</span>
              <button
                type="button"
                onClick={() => setShareNotice(null)}
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                Đóng
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
              <div className="lg:col-span-8 space-y-5">
                <Skeleton className="h-96 w-full rounded-2xl" />
                <Skeleton className="h-10 w-3/4" />
                <Skeleton className="h-32 w-full rounded-2xl" />
              </div>
              <div className="lg:col-span-4">
                <Skeleton className="h-80 w-full rounded-2xl" />
              </div>
            </div>
          ) : !post ? (
            <Card>
              <div className="py-10 text-center space-y-3">
                <p className="text-slate-700 font-semibold">Không tìm thấy bài đăng công khai này.</p>
                <Link
                  to="/tim-phong"
                  className="inline-flex rounded-xl bg-[#0F2942] text-white px-4 py-2 text-sm font-semibold"
                >
                  Quay lại danh sách tìm phòng
                </Link>
              </div>
            </Card>
          ) : (
            <>
              {/* Clear DEMO identification banner */}
              {post.isDemo && (
                <div
                  role="note"
                  className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                    <span className="shrink-0">
                      <Badge label="DEMO" variant="warning" />
                    </span>
                    <span className="font-medium">
                      Dữ liệu minh họa TP.HCM phục vụ trải nghiệm bộ lọc, bản đồ và dự toán TrueRent — không phải địa chỉ kinh doanh thật.
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-amber-800 shrink-0">Mã tin #{post.id}</span>
                </div>
              )}

              {/* Desktop 70% Main (8/12 cols) / 30% Sticky Sidebar (4/12 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                {/* 70% MAIN CONTENT COLUMN */}
                <div className="lg:col-span-8 space-y-6 min-w-0">
                  {/* 1. HERO GALLERY + THUMBNAILS + LIGHTBOX TRIGGER */}
                  <div className="rounded-2xl overflow-hidden bg-white border border-slate-200/90 shadow-sm">
                    <div className="relative bg-slate-900">
                      {photos.length >= 3 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 bg-white">
                          <div className="sm:col-span-8 relative aspect-[16/10] sm:aspect-auto sm:h-[390px] overflow-hidden bg-slate-100 group">
                            <button
                              type="button"
                              onClick={() => setLightboxOpen(true)}
                              aria-label="Mở thư viện ảnh phóng to"
                              className="w-full h-full block text-left"
                            >
                              <img
                                src={photos[activePhotoIdx]?.url || photos[0].url}
                                alt={post.title}
                                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => stepPhoto(-1)}
                              aria-label="Ảnh trước"
                              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#091A2B]/75 hover:bg-[#091A2B] text-white flex items-center justify-center shadow-md"
                            >
                              <ChevronLeftIcon className="w-5 h-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => stepPhoto(1)}
                              aria-label="Ảnh tiếp theo"
                              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#091A2B]/75 hover:bg-[#091A2B] text-white flex items-center justify-center shadow-md"
                            >
                              <ChevronRightIcon className="w-5 h-5" />
                            </button>
                          </div>

                          <div className="hidden sm:grid sm:col-span-4 grid-rows-2 gap-1.5 h-[390px]">
                            {[1, 2].map((offset) => {
                              const sideIdx = (activePhotoIdx + offset) % photos.length
                              const sidePhoto = photos[sideIdx]
                              return (
                                <button
                                  key={`${sidePhoto.id}-${offset}`}
                                  type="button"
                                  onClick={() => {
                                    setActivePhotoIdx(sideIdx)
                                    setLightboxOpen(true)
                                  }}
                                  aria-label={`Xem ảnh ${sideIdx + 1}`}
                                  className="relative w-full h-full overflow-hidden bg-slate-100 group"
                                >
                                  <img
                                    src={sidePhoto.url}
                                    alt={`${post.title} - ảnh ${sideIdx + 1}`}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                  />
                                  {offset === 2 && (
                                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-[#091A2B]/85 backdrop-blur-sm text-white text-xs font-bold px-3 py-1.5 shadow-md">
                                      <PhotoIcon className="w-4 h-4 text-cyan-300" />
                                      <span>Xem tất cả {photos.length} ảnh</span>
                                    </span>
                                  )}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setLightboxOpen(true)}
                            aria-label="Mở thư viện ảnh phóng to"
                            className="w-full h-full block"
                          >
                            <img
                              src={photos[activePhotoIdx]?.url || photos[0].url}
                              alt={post.title}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          {photos.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() => stepPhoto(-1)}
                                aria-label="Ảnh trước"
                                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#091A2B]/75 hover:bg-[#091A2B] text-white flex items-center justify-center"
                              >
                                <ChevronLeftIcon className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => stepPhoto(1)}
                                aria-label="Ảnh tiếp theo"
                                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#091A2B]/75 hover:bg-[#091A2B] text-white flex items-center justify-center"
                              >
                                <ChevronRightIcon className="w-5 h-5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Thumbnail Strip */}
                    <div className="p-3 bg-white border-t border-slate-100 flex items-center justify-between gap-3">
                      <div className="flex gap-2 overflow-x-auto pb-0.5">
                        {photos.map((ph, idx) => (
                          <button
                            key={ph.id || idx}
                            type="button"
                            onClick={() => setActivePhotoIdx(idx)}
                            aria-label={`Chọn ảnh thu nhỏ ${idx + 1}`}
                            className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                              idx === activePhotoIdx
                                ? 'border-cyan-600 ring-2 ring-cyan-100'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img src={ph.url} alt="" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 hover:border-cyan-300 bg-slate-50 hover:bg-cyan-50 px-3 py-2 text-xs font-semibold text-[#0F2942] transition-colors"
                      >
                        <PhotoIcon className="w-4 h-4 text-cyan-700" />
                        <span>
                          Phóng to ({activePhotoIdx + 1}/{photos.length})
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* 2. LISTING HEADER, SPECS, LEASE TERMS & DESCRIPTION */}
                  <Card>
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {post.isDemo && <Badge label="DEMO" variant="warning" />}
                          <Badge label={TYPE_LABEL[post.type] || post.type} variant="cyan" />
                          {post.roomType && <Badge label={post.roomType} variant="neutral" />}
                          {post.type === 'FOR_RENT' && (
                            <Badge
                              label={isAvailable ? 'Còn phòng trống' : 'Phòng đã có người giữ'}
                              variant={isAvailable ? 'success' : 'warning'}
                            />
                          )}
                          {post.status !== 'PUBLISHED' && <Badge label={post.status} variant="warning" />}
                          {post.rating && <Badge label={`Đánh giá ${post.rating}/5 ★`} variant="success" />}
                        </div>

                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                          <ClockIcon className="w-3.5 h-3.5 text-slate-400" />
                          <span>Cập nhật: {new Date(post.updatedAt).toLocaleString('vi-VN')}</span>
                        </span>
                      </div>

                      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight tracking-tight">
                        {post.title}
                      </h1>

                      <p className="flex items-start gap-2 text-sm text-slate-600">
                        <MapPinIcon className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
                        <span>{post.location}</span>
                      </p>

                      {/* Key Metrics Highlight Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gradient-to-r from-slate-50 via-white to-cyan-50/40 rounded-2xl p-4 border border-slate-200/90">
                        <div>
                          <p className="text-xs text-slate-500">Giá thuê / tháng</p>
                          <p className="text-lg sm:text-xl font-extrabold text-[#0F2942] mt-0.5">
                            {post.price !== null ? `${post.price.toLocaleString('vi-VN')} đ` : 'Không áp dụng'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Diện tích</p>
                          <p className="text-lg font-bold text-slate-900 mt-0.5">
                            {post.area !== null ? `${post.area} m²` : 'Chưa công bố'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Tiền đặt cọc</p>
                          <p className="text-base font-bold text-slate-900 mt-0.5">
                            {post.depositAmount !== null && post.depositAmount !== undefined
                              ? `${post.depositAmount.toLocaleString('vi-VN')} đ`
                              : 'Hỏi người đăng'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Trạng thái phòng</p>
                          <p
                            className={`text-sm font-bold mt-1 ${
                              isAvailable ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {post.room
                              ? `${post.room.roomNumber} · ${
                                  post.room.status === 'AVAILABLE'
                                    ? 'Còn trống'
                                    : post.room.status === 'OCCUPIED'
                                      ? 'Đang thuê'
                                      : post.room.status === 'MAINTENANCE'
                                        ? 'Bảo trì'
                                        : post.room.status
                                }`
                              : 'Tin cộng đồng'}
                          </p>
                        </div>
                      </div>

                      {/* Deposit & Lease Conditions Table */}
                      {post.type === 'FOR_RENT' && (
                        <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-3">
                          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <ShieldCheckIcon className="w-4 h-4 text-cyan-700" />
                            <span>Điều kiện thuê & Thông tin phòng công khai</span>
                          </h2>
                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs sm:text-sm">
                            <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                              <dt className="text-slate-500">Loại hình phòng</dt>
                              <dd className="font-semibold text-slate-900">{post.roomType || 'Phòng trọ'}</dd>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                              <dt className="text-slate-500">Số người ở tối đa</dt>
                              <dd className="font-semibold text-slate-900">
                                {post.room?.capacity ? `${post.room.capacity} người` : 'Trao đổi trực tiếp'}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                              <dt className="text-slate-500">Kỳ hạn thuê tối thiểu</dt>
                              <dd className="font-semibold text-slate-900">
                                {post.minLeaseMonths ? `${post.minLeaseMonths} tháng` : 'Chưa công bố'}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                              <dt className="text-slate-500">Thời gian báo trước khi trả</dt>
                              <dd className="font-semibold text-slate-900">
                                {post.noticeDays !== null && post.noticeDays !== undefined
                                  ? `${post.noticeDays} ngày`
                                  : 'Chưa công bố'}
                              </dd>
                            </div>
                          </dl>
                        </div>
                      )}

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

                      {post.videoUrl && (
                        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <p className="text-sm font-bold text-slate-900">Video giới thiệu thực tế</p>
                            <p className="text-xs text-slate-500 truncate max-w-md">{post.videoUrl}</p>
                          </div>
                          <a
                            href={post.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white px-3.5 py-2 text-xs font-bold transition-colors"
                          >
                            Mở xem Video ↗
                          </a>
                        </div>
                      )}

                      {post.amenities.length > 0 && (
                        <div>
                          <h2 className="text-base font-bold text-slate-900 mb-2.5">Tiện ích phòng & khu nhà</h2>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {post.amenities.map((am) => (
                              <div
                                key={am}
                                className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200/90 px-3 py-2 text-xs font-semibold text-slate-800"
                              >
                                <CheckCircleIcon className="w-4 h-4 text-cyan-700 shrink-0" />
                                <span>{am}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>

                  {/* 2.5 TRUST PASSPORT & VACANCY EVIDENCE (US-121, US-122, US-126, US-128, US-134) */}
                  {post.type === 'FOR_RENT' && (
                    <TrustPassportPanel
                      postId={post.id}
                      isAuthor={user?.id === post.authorId}
                    />
                  )}

                  {/* 3. TRUERENT TRANSPARENT COST ESTIMATOR */}
                  {post.type === 'FOR_RENT' && (
                    <div id="truerent-section" className="scroll-mt-20">
                      <TrueRentTransparencyPanel
                        postId={post.id}
                        postTitle={post.title}
                        onAskAuthor={() => void handleStartChat()}
                      />
                    </div>
                  )}

                  {/* 4. LEAFLET ILLUSTRATIVE / BLURRED LOCATION MAP */}
                  <ListingLocationMap
                    title={post.title}
                    location={post.location}
                    price={post.price}
                    lat={post.displayLat}
                    lng={post.displayLng}
                    isBlurred={post.isLocationBlurred}
                    isDemo={post.isDemo}
                  />

                  {/* 5. RELATED ROOMS IN THE SAME HCMC AREA */}
                  {related.sameArea.length > 0 && (
                    <section aria-labelledby="related-area-heading" className="space-y-4">
                      <div className="flex flex-wrap items-end justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-cyan-700">
                            Cùng địa bàn
                          </p>
                          <h2 id="related-area-heading" className="text-xl font-bold text-slate-900">
                            Phòng trọ liên quan tại {related.areaName || 'khu vực lân cận'}
                          </h2>
                        </div>
                        {related.areaName && (
                          <Link
                            to={`/tim-phong?region=${encodeURIComponent(related.areaName)}`}
                            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#0F2942] hover:text-cyan-700"
                          >
                            <span>Xem tất cả tại {related.areaName}</span>
                            <ChevronRightIcon className="w-4 h-4" />
                          </Link>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {related.sameArea.slice(0, 4).map((item) => (
                          <ListingCard
                            key={item.id}
                            post={item}
                            onToggleLike={handleRelatedToggleLike}
                            onToggleSave={handleRelatedToggleSave}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 6. SIMILAR LISTINGS BY MONTHLY PRICE */}
                  {related.similarPrice.length > 0 && (
                    <section aria-labelledby="similar-price-heading" className="space-y-4">
                      <div className="flex flex-wrap items-end justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-cyan-700">
                            Cùng tầm ngân sách
                          </p>
                          <h2 id="similar-price-heading" className="text-xl font-bold text-slate-900">
                            Gợi ý tin tương tự theo mức giá
                          </h2>
                        </div>
                        <Link
                          to="/tim-phong"
                          className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#0F2942] hover:text-cyan-700"
                        >
                          <span>Mở bộ lọc giá</span>
                          <ChevronRightIcon className="w-4 h-4" />
                        </Link>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {related.similarPrice.slice(0, 4).map((item) => (
                          <ListingCard
                            key={item.id}
                            post={item}
                            onToggleLike={handleRelatedToggleLike}
                            onToggleSave={handleRelatedToggleSave}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 7. COMMENTS & PUBLIC Q&A */}
                  <Card title={`Bình luận & Hỏi đáp (${post.commentsCount})`}>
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
                          <span>Đăng nhập để bình luận, nhắn tin, thích hoặc lưu tin đăng này.</span>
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
                                      <Button size="sm" onClick={() => void handleSaveEdit(cmt.id)}>
                                        Lưu
                                      </Button>
                                      <Button size="sm" variant="secondary" onClick={() => setEditingId(null)}>
                                        Hủy
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-sm text-slate-700 whitespace-pre-line">{cmt.content}</p>
                                )}

                                {replyToId === cmt.id && (
                                  <form
                                    onSubmit={(e) => void handleCreateComment(e, cmt.id)}
                                    className="pl-4 border-l-2 border-cyan-200 space-y-2"
                                  >
                                    <input
                                      type="text"
                                      value={replyText}
                                      onChange={(e) => setReplyText(e.target.value)}
                                      placeholder={`Trả lời ${cmt.author.fullName}...`}
                                      className="input-field text-sm"
                                      required
                                    />
                                    <div className="flex gap-2">
                                      <Button type="submit" size="sm" loading={submittingComment}>
                                        Gửi trả lời
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => setReplyToId(null)}
                                      >
                                        Hủy
                                      </Button>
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

                {/* 30% STICKY SIDEBAR COLUMN */}
                <aside className="lg:col-span-4 space-y-5 lg:sticky top-20">
                  {/* Author & Contact Card */}
                  <div className="rounded-2xl bg-white border border-slate-200/90 shadow-md overflow-hidden">
                    {/* Top Price Summary Strip */}
                    <div className="bg-[#0F2942] text-white p-5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs text-cyan-300 font-semibold uppercase tracking-wider">
                          Giá thuê niêm yết
                        </span>
                        {post.type === 'FOR_RENT' && (
                          <span className="rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 text-[11px] font-bold px-2.5 py-0.5">
                            {isAvailable ? 'Còn phòng' : 'Đã giữ chỗ'}
                          </span>
                        )}
                      </div>
                      <p className="text-2xl font-extrabold tracking-tight text-white">
                        {post.price !== null ? (
                          <>
                            {post.price.toLocaleString('vi-VN')} đ
                            <span className="text-sm font-medium text-slate-200"> / tháng</span>
                          </>
                        ) : (
                          'Tin cộng đồng'
                        )}
                      </p>
                      {post.type === 'FOR_RENT' && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <a
                            href="#truerent-section"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-white transition-colors"
                          >
                            <ReceiptIcon className="w-3.5 h-3.5" />
                            <span>Xem dự toán tổng chi phí TrueRent</span>
                            <ChevronRightIcon className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            data-testid="detail-compare-toggle"
                            onClick={() =>
                              toggleCompare({
                                id: post.id,
                                title: post.title,
                                price: post.price,
                                area: post.area,
                                location: post.location,
                                coverUrl: photos[0]?.url || '/images/hero-residence.jpg',
                              })
                            }
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-colors ${
                              isInCompare(post.id)
                                ? 'bg-emerald-400/20 border-emerald-300 text-emerald-100'
                                : 'bg-white/10 border-white/25 text-cyan-200 hover:bg-white/20'
                            }`}
                          >
                            {isInCompare(post.id)
                              ? `✓ Đang so sánh (${compareItems.length}/${MAX_COMPARE_ROOMS})`
                              : `+ So sánh phòng (${compareItems.length}/${MAX_COMPARE_ROOMS})`}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="p-5 space-y-4">
                      {/* Author Avatar & Meta */}
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-full bg-cyan-100 border-2 border-cyan-300 text-[#0F2942] font-extrabold text-base flex items-center justify-center shrink-0">
                          {getInitials(post.author.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-base font-bold text-slate-900 truncate">{post.author.fullName}</p>
                            <Badge label={primaryRole} variant="cyan" />
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Đăng ngày {new Date(post.createdAt).toLocaleDateString('vi-VN')}
                          </p>
                        </div>
                      </div>

                      {post.isDemo && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 leading-relaxed">
                          Tài khoản người đăng mẫu <strong>[DEMO]</strong>. Tin nhắn thử nghiệm chỉ lưu trong hộp thư mẫu cô lập, không gửi đến người dùng thật.
                        </div>
                      )}

                      {post.room && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <BuildingIcon className="w-4 h-4 text-cyan-700 shrink-0" />
                            <span className="line-clamp-1">{post.room.houseName}</span>
                          </div>
                          <p className="text-slate-600">
                            Mã phòng: <strong className="text-slate-800">{post.room.roomNumber}</strong>
                            {post.area ? ` · ${post.area} m²` : ''}
                          </p>
                          <p className="text-slate-500 line-clamp-2">{post.room.houseAddress}</p>
                        </div>
                      )}

                      {/* Primary Chat & Booking Actions */}
                      {user?.id !== post.authorId ? (
                        <div className="space-y-2.5">
                          <Button
                            variant="primary"
                            size="lg"
                            onClick={() => void handleStartChat()}
                            loading={startingChat}
                            className="w-full"
                          >
                            <span className="inline-flex items-center gap-2">
                              <ChatBubbleIcon className="w-4 h-4" />
                              <span>Nhắn tin với người đăng</span>
                            </span>
                          </Button>
                          {post.type === 'FOR_RENT' && (
                            <Button
                              variant="secondary"
                              size="lg"
                              onClick={handleOpenBookingModal}
                              className="w-full !border-cyan-300 !bg-cyan-50/80 hover:!bg-cyan-100 !text-[#0F2942] font-semibold"
                            >
                              <span className="inline-flex items-center gap-2">
                                <ClockIcon className="w-4 h-4 text-cyan-700" />
                                <span>Đặt lịch hẹn xem phòng</span>
                              </span>
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Link
                            to="/marketplace"
                            className="w-full inline-flex items-center justify-center rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white font-semibold py-2.5 px-4 text-sm transition-colors"
                          >
                            Quản lý tin đăng của bạn
                          </Link>
                          <Link
                            to="/appointments"
                            className="w-full inline-flex items-center justify-center rounded-xl border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-[#0F2942] font-semibold py-2 px-4 text-xs transition-colors"
                          >
                            Xem lịch hẹn khách đặt (/appointments)
                          </Link>
                        </div>
                      )}

                      {/* 4 Secondary Actions: Save, Share, Like, Report */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button
                          variant={post.isSaved ? 'primary' : 'secondary'}
                          onClick={() => void handleSave()}
                          className="w-full"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <BookmarkIcon className="w-4 h-4" />
                            <span>{post.isSaved ? `Đã lưu (${post.savesCount})` : `Lưu tin (${post.savesCount})`}</span>
                          </span>
                        </Button>

                        <Button variant="secondary" onClick={() => void handleShare()} className="w-full">
                          <span className="inline-flex items-center gap-1.5">
                            <ShareIcon className="w-4 h-4" />
                            <span>Chia sẻ</span>
                          </span>
                        </Button>

                        <Button
                          variant={post.isLiked ? 'primary' : 'secondary'}
                          onClick={() => void handleLike()}
                          className="w-full"
                        >
                          <span>{post.isLiked ? `♥ Đã thích (${post.likesCount})` : `♡ Thích (${post.likesCount})`}</span>
                        </Button>

                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (!user) return navigate('/login')
                            setReportSuccess(null)
                            setReportError(null)
                            setReportOpen(true)
                          }}
                          className="w-full text-rose-700 hover:bg-rose-50 border border-slate-200"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <FlagIcon className="w-4 h-4" />
                            <span>Báo cáo</span>
                          </span>
                        </Button>
                      </div>

                      {shareNotice && (
                        <div
                          role="status"
                          className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800"
                        >
                          {shareNotice}
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                        Bảo vệ quyền riêng tư: TrọMate không công khai CCCD, dữ liệu hợp đồng khách đang thuê hoặc số điện thoại cá nhân khi chưa được phép.
                      </p>
                    </div>
                  </div>

                  {/* US-099 & US-100: CTV Referral Lead Card */}
                  {post.referralCode && (
                    <Card title="Đặt lịch xem phòng (Mã giới thiệu CTV)">
                      <form onSubmit={(e) => void handleSubmitLead(e)} className="space-y-3">
                        <p className="text-xs text-slate-600">
                          Mã giới thiệu: <strong className="text-[#0F2942]">{post.referralCode}</strong>
                        </p>
                        {leadSuccess && (
                          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-semibold text-emerald-800">
                            {leadSuccess}
                          </div>
                        )}
                        <input
                          type="text"
                          value={leadName}
                          onChange={(e) => setLeadName(e.target.value)}
                          placeholder="Họ tên của bạn"
                          className="input-field text-sm"
                          required
                        />
                        <input
                          type="text"
                          value={leadContact}
                          onChange={(e) => setLeadContact(e.target.value)}
                          placeholder="Số điện thoại hoặc Email liên hệ"
                          className="input-field text-sm"
                          required
                        />
                        <textarea
                          rows={2}
                          value={leadNote}
                          onChange={(e) => setLeadNote(e.target.value)}
                          placeholder="Thời gian muốn xem phòng (tùy chọn)..."
                          className="input-field text-sm"
                        />
                        <Button type="submit" size="sm" loading={leadSubmitting} className="w-full">
                          Gửi yêu cầu xem phòng
                        </Button>
                      </form>
                    </Card>
                  )}
                </aside>
              </div>

              {/* BOTTOM: HCMC DISTRICT DISCOVERY DIRECTORY */}
              <div className="pt-4">
                <DistrictDiscoverySection
                  activeRegion={areaBreadcrumb || undefined}
                  compact
                  title="Khám phá phòng trọ các quận/huyện khác tại TP.HCM"
                />
              </div>
            </>
          )}
        </div>

        {/* MOBILE STICKY BOTTOM CONTACT CTA BAR */}
        {post && (
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-[0_-6px_24px_rgba(15,41,66,0.12)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-extrabold text-[#0F2942] truncate">
                {post.price !== null ? `${post.price.toLocaleString('vi-VN')} đ/tháng` : post.title}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {post.area ? `${post.area} m² · ` : ''}
                {isAvailable ? 'Còn phòng' : 'Tin cộng đồng'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant={post.isSaved ? 'primary' : 'secondary'} size="sm" onClick={() => void handleSave()}>
                <BookmarkIcon className="w-4 h-4" />
              </Button>
              {user?.id !== post.authorId && (
                <Button variant="primary" size="sm" onClick={() => void handleStartChat()} loading={startingChat}>
                  <span className="inline-flex items-center gap-1.5">
                    <ChatBubbleIcon className="w-4 h-4" />
                    <span>Nhắn tin</span>
                  </span>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* FULL-SCREEN IMAGE LIGHTBOX MODAL */}
        {lightboxOpen && post && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Thư viện ảnh phòng trọ"
            className="fixed inset-0 z-50 bg-[#091A2B]/95 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 text-white">
              <div className="min-w-0">
                <p className="text-sm font-bold truncate text-white">{post.title}</p>
                <p className="text-xs text-cyan-300">
                  Ảnh {activePhotoIdx + 1} / {photos.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-3.5 py-2 text-xs font-bold text-white transition-colors"
              >
                Đóng (Esc)
              </button>
            </div>

            <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPhoto(-1)}
                  aria-label="Ảnh trước trong hộp ảnh"
                  className="absolute left-1 sm:left-4 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center"
                >
                  <ChevronLeftIcon className="w-6 h-6" />
                </button>
              )}

              <img
                src={photos[activePhotoIdx]?.url || photos[0].url}
                alt={`${post.title} - ảnh ${activePhotoIdx + 1}`}
                className="max-h-[72vh] max-w-full object-contain rounded-xl shadow-2xl"
              />

              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPhoto(1)}
                  aria-label="Ảnh tiếp theo trong hộp ảnh"
                  className="absolute right-1 sm:right-4 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center"
                >
                  <ChevronRightIcon className="w-6 h-6" />
                </button>
              )}
            </div>

            {photos.length > 1 && (
              <div className="flex justify-center gap-2 overflow-x-auto py-1">
                {photos.map((ph, idx) => (
                  <button
                    key={ph.id || idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 ${
                      idx === activePhotoIdx ? 'border-cyan-400' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={ph.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Report Post Modal (US-082) */}
        {reportOpen && (
          <ModalDialog
            isOpen={reportOpen}
            onClose={() => setReportOpen(false)}
            title="Báo cáo bài đăng không phù hợp"
          >
            <form onSubmit={(e) => void handleSubmitReport(e)} className="space-y-4">
              {reportError && <ErrorMessage message={reportError} />}
              {reportSuccess ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-800">
                    {reportSuccess}
                  </div>
                  <div className="flex justify-end">
                    <Button type="button" onClick={() => setReportOpen(false)}>
                      Đóng
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="form-group">
                    <label htmlFor="report-reason" className="label">
                      Lý do báo cáo
                    </label>
                    <select
                      id="report-reason"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="input-field"
                    >
                      <option value="Thông tin không chính xác">Thông tin không chính xác</option>
                      <option value="Phòng đã cho thuê nhưng chưa đóng tin">Phòng đã cho thuê nhưng chưa đóng tin</option>
                      <option value="Dấu hiệu lừa đảo đặt cọc">Dấu hiệu lừa đảo đặt cọc</option>
                      <option value="Nội dung phản cảm / spam">Nội dung phản cảm / spam</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="report-severity" className="label">
                      Mức độ ưu tiên
                    </label>
                    <select
                      id="report-severity"
                      value={reportSeverity}
                      onChange={(e) => setReportSeverity(e.target.value)}
                      className="input-field"
                    >
                      <option value="LOW">Thấp — Góp ý chỉnh sửa thông tin</option>
                      <option value="MEDIUM">Trung bình — Sai lệch giá/trạng thái phòng</option>
                      <option value="HIGH">Cao — Nghi ngờ thu cọc bất thường / spam</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="report-detail" className="label">
                      Chi tiết bổ sung (tùy chọn)
                    </label>
                    <textarea
                      id="report-detail"
                      rows={3}
                      value={reportDetail}
                      onChange={(e) => setReportDetail(e.target.value)}
                      maxLength={500}
                      placeholder="Mô tả cụ thể điểm chưa chính xác..."
                      className="input-field"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="secondary" onClick={() => setReportOpen(false)}>
                      Hủy
                    </Button>
                    <Button type="submit" loading={submittingReport}>
                      Gửi báo cáo
                    </Button>
                  </div>
                </>
              )}
            </form>
          </ModalDialog>
        )}

        {/* Modal Đặt lịch hẹn xem phòng (Hoàng Minh Triều) */}
        {apptOpen && post && (
          <ModalDialog
            isOpen={apptOpen}
            title="Đặt lịch hẹn xem phòng"
            onClose={() => setApptOpen(false)}
          >
            <form onSubmit={handleSubmitAppointment} className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1">
                <p className="font-bold text-slate-900 line-clamp-1">{post.title}</p>
                <p className="text-slate-500">
                  Người tiếp đón: <strong>{post.author.fullName}</strong>
                </p>
              </div>

              {apptError && <ErrorMessage message={apptError} />}

              {apptSuccess ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-800">
                    {apptSuccess}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Link
                      to="/appointments"
                      className="text-sm font-semibold text-cyan-700 hover:underline"
                    >
                      Mở trang Lịch hẹn của tôi →
                    </Link>
                    <Button type="button" variant="secondary" onClick={() => setApptOpen(false)}>
                      Đóng
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="form-group">
                    <label htmlFor="appt-datetime" className="label">
                      Ngày & giờ hẹn xem phòng <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="appt-datetime"
                      type="datetime-local"
                      value={apptDateTime}
                      onChange={(e) => setApptDateTime(e.target.value)}
                      required
                      className="input-field"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="appt-phone" className="label">
                      Số điện thoại liên hệ <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="appt-phone"
                      type="tel"
                      value={apptPhone}
                      onChange={(e) => setApptPhone(e.target.value)}
                      placeholder="VD: 0901234567"
                      required
                      maxLength={20}
                      className="input-field"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="appt-note" className="label">
                      Lời nhắn cho chủ trọ (tùy chọn)
                    </label>
                    <textarea
                      id="appt-note"
                      rows={3}
                      value={apptNote}
                      onChange={(e) => setApptNote(e.target.value)}
                      maxLength={500}
                      placeholder="VD: Em đi cùng 1 bạn, muốn xem thử chỗ để xe..."
                      className="input-field"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="secondary" onClick={() => setApptOpen(false)}>
                      Hủy
                    </Button>
                    <Button type="submit" loading={apptSubmitting}>
                      Xác nhận đặt lịch
                    </Button>
                  </div>
                </>
              )}
            </form>
          </ModalDialog>
        )}
      </div>
      <TrueRentCompareTray />
    </Layout>
  )
}
