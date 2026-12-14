import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import {
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MapPinIcon,
  PhotoIcon,
  ShieldCheckIcon,
} from '../components/Icons'
import { useAuth } from '../services/authContext'
import { AccountRole, normalizeFrontendRoles, ROLE_META } from '../services/accountCenterApi'
import {
  createPostApi,
  EligibleRoomOption,
  fetchEligibleRooms,
  fetchHcmcDistrictDiscoveryApi,
  fetchPostDetail,
  HcmcDistrictStat,
  PostType,
  publishPostApi,
  updatePostApi,
} from '../services/postApi'

const WIZARD_STEPS = [
  { id: 1, title: 'Khu vực', desc: 'Địa bàn & liên kết phòng' },
  { id: 2, title: 'Thông tin', desc: 'Tiêu đề, giá, diện tích & tiện ích' },
  { id: 3, title: 'Hình ảnh', desc: 'Tải ảnh thật hoặc ảnh từ phòng' },
  { id: 4, title: 'Video', desc: 'Video giới thiệu (tùy chọn)' },
  { id: 5, title: 'Liên hệ', desc: 'Người phụ trách tiếp khách' },
  { id: 6, title: 'Xem trước', desc: 'Kiểm tra & lưu nháp / xuất bản' },
] as const

const ROOM_TYPES = [
  'Phòng đơn',
  'Phòng sinh viên',
  'Phòng có gác',
  'Studio',
  'Căn hộ mini',
  'Phòng ở ghép',
]

const AMENITY_OPTIONS = [
  'Máy lạnh',
  'Wi-Fi',
  'WC riêng',
  'Tủ lạnh',
  'Máy giặt',
  'Kệ bếp',
  'Ban công / Cửa sổ',
  'Chỗ để xe',
  'Khóa vân tay',
  'Giờ giấc tự do',
]

const LEGAL_SAMPLE_PHOTOS = [
  { label: 'Studio sáng hiện đại', url: '/images/room-studio.jpg' },
  { label: 'Phòng có gác lửng', url: '/images/room-loft.jpg' },
  { label: 'Phòng sinh viên gọn gàng', url: '/images/room-student.jpg' },
  { label: 'Căn hộ mini ban công', url: '/images/cat-mini-apt.jpg' },
  { label: 'Phòng ở ghép 2 giường', url: '/images/room-shared.jpg' },
]

function formatHttpPostingError(err: any): string {
  const status: number | undefined = err?.response?.status
  const serverMsg: string | undefined = err?.response?.data?.error?.message
  if (status === 400) return `[400 Dữ liệu chưa hợp lệ] ${serverMsg || 'Vui lòng kiểm tra lại các trường thông tin.'}`
  if (status === 401) return `[401 Phiên đăng nhập hết hạn] ${serverMsg || 'Vui lòng đăng nhập lại để tiếp tục.'}`
  if (status === 403) return `[403 Không đủ quyền] ${serverMsg || 'Vai trò hiện tại của bạn không có quyền thực hiện thao tác này.'}`
  if (status === 409) return `[409 Trùng lặp / Xung đột] ${serverMsg || 'Tin đăng hoặc phòng liên kết đang có xung đột trạng thái.'}`
  if (status === 422) return `[422 Giá trị vượt giới hạn] ${serverMsg || 'Một số giá trị vượt quá giới hạn nghiệp vụ cho phép.'}`
  if (status && status >= 500) return `[500 Lỗi máy chủ] ${serverMsg || 'Không thể xử lý yêu cầu lúc này, vui lòng thử lại.'}`
  return serverMsg || 'Không thể lưu bài đăng. Vui lòng kiểm tra kết nối mạng.'
}

export default function AccountPostWizardPage() {
  const { id } = useParams()
  const locationObj = useLocation()
  const editPostId = id ? Number(id) : null
  const isEditMode = Boolean(editPostId && Number.isInteger(editPostId) && editPostId > 0)

  const navigate = useNavigate()
  const auth = useAuth()
  const { user } = auth

  const allRoles = useMemo(() => normalizeFrontendRoles(user?.roles), [user?.roles])
  const postingRoles = useMemo<AccountRole[]>(
    () => allRoles.filter((r) => r !== 'ADMIN'),
    [allRoles]
  )
  const activeRole = auth.activeRole
  const isAdminOnly = allRoles.includes('ADMIN') && postingRoles.length === 0
  const isInAdminContext = activeRole === 'ADMIN'
  const canPostForRentInActiveRole = activeRole === 'LANDLORD' || activeRole === 'COLLABORATOR'
  const isCollaboratorOnlyContext = activeRole === 'COLLABORATOR'

  const [step, setStep] = useState<number>(1)
  const [loadingInit, setLoadingInit] = useState(true)
  const [eligibleRooms, setEligibleRooms] = useState<EligibleRoomOption[]>([])
  const [districts, setDistricts] = useState<HcmcDistrictStat[]>([])
  const [persistedPostId, setPersistedPostId] = useState<number | null>(
    isEditMode && editPostId ? editPostId : null
  )
  const submitLockRef = useRef(false)

  // Step 1: Khu vực & Phòng
  const [postType, setPostType] = useState<PostType>(
    canPostForRentInActiveRole ? 'FOR_RENT' : 'ROOMMATE'
  )
  const [roomId, setRoomId] = useState('')
  const [districtName, setDistrictName] = useState('Quận 7')
  const [streetDetail, setStreetDetail] = useState('')
  const [blurLocation, setBlurLocation] = useState(true)

  // Step 2: Thông tin chi tiết
  const [title, setTitle] = useState('')
  const [roomType, setRoomType] = useState('Studio')
  const [price, setPrice] = useState('')
  const [area, setArea] = useState('')
  const [depositAmount, setDepositAmount] = useState('')
  const [minLeaseMonths, setMinLeaseMonths] = useState('6')
  const [noticeDays, setNoticeDays] = useState('30')
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([
    'Máy lạnh',
    'Wi-Fi',
    'WC riêng',
  ])
  const [content, setContent] = useState('')
  const [shareScope, setShareScope] = useState('')
  const [rating, setRating] = useState('5')

  // Step 3: Hình ảnh
  const [photos, setPhotos] = useState<string[]>([])
  const [customPhotoUrl, setCustomPhotoUrl] = useState('')

  // Step 4: Video
  const [videoUrl, setVideoUrl] = useState('')

  // Step 5: Liên hệ
  const [contactName, setContactName] = useState(user?.fullName || '')
  const [contactPhone, setContactPhone] = useState(user?.phone || '')

  // Status & field-level errors
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    setPersistedPostId(isEditMode && editPostId ? editPostId : null)
  }, [isEditMode, editPostId])

  useEffect(() => {
    if (locationObj.search.includes('saved=draft')) {
      setNotice('Đã lưu bản nháp vào cơ sở dữ liệu. Dữ liệu được giữ nguyên khi tải lại trang.')
    }
  }, [locationObj.search])

  // Ensure postType matches activeRole capabilities when creating a new post
  useEffect(() => {
    if (!isEditMode && !canPostForRentInActiveRole && postType === 'FOR_RENT') {
      setPostType('ROOMMATE')
    }
  }, [isEditMode, canPostForRentInActiveRole, postType])

  useEffect(() => {
    if (user && !isEditMode) {
      setContactName((prev) => prev || user.fullName || '')
      setContactPhone((prev) => prev || user.phone || '')
    }
  }, [user, isEditMode])

  const loadInitial = useCallback(async () => {
    if (isAdminOnly || isInAdminContext) {
      setLoadingInit(false)
      return
    }
    setLoadingInit(true)
    setError(null)
    try {
      const [roomsRes, distRes] = await Promise.all([
        canPostForRentInActiveRole
          ? fetchEligibleRooms(activeRole).catch(() => [])
          : Promise.resolve([]),
        fetchHcmcDistrictDiscoveryApi().catch(() => null),
      ])
      setEligibleRooms(roomsRes)
      if (distRes?.areas) setDistricts(distRes.areas)

      if (isEditMode && editPostId) {
        const detail = await fetchPostDetail(editPostId)
        if (user?.id && detail.authorId !== user.id) {
          setError('[403 Không đủ quyền] Chỉ tác giả tạo bài mới được chỉnh sửa tin đăng này.')
          return
        }
        setPostType(detail.type)
        setRoomId(detail.roomId ? String(detail.roomId) : '')
        setTitle(detail.title)
        setContent(detail.content)
        setRoomType(detail.roomType || 'Studio')
        setPrice(detail.price !== null ? String(detail.price) : '')
        setArea(detail.area !== null ? String(detail.area) : '')
        setDepositAmount(
          detail.depositAmount !== null && detail.depositAmount !== undefined
            ? String(detail.depositAmount)
            : ''
        )
        setMinLeaseMonths(
          detail.minLeaseMonths !== null && detail.minLeaseMonths !== undefined
            ? String(detail.minLeaseMonths)
            : ''
        )
        setNoticeDays(
          detail.noticeDays !== null && detail.noticeDays !== undefined
            ? String(detail.noticeDays)
            : ''
        )
        setSelectedAmenities(detail.amenities || [])
        setShareScope(detail.shareScope || '')
        setRating(detail.rating !== null ? String(detail.rating) : '5')
        setPhotos(detail.photos.map((p) => p.url))
        setVideoUrl(detail.videoUrl || '')
        setContactName(detail.contactName || user?.fullName || '')
        setContactPhone(detail.contactPhone || user?.phone || '')

        if (detail.detectedArea) {
          setDistrictName(detail.detectedArea)
          setStreetDetail(detail.location)
        } else {
          setStreetDetail(detail.location)
        }
      }
    } catch (err: any) {
      setError(formatHttpPostingError(err))
    } finally {
      setLoadingInit(false)
    }
  }, [
    isAdminOnly,
    isInAdminContext,
    canPostForRentInActiveRole,
    activeRole,
    isEditMode,
    editPostId,
    user?.id,
    user?.fullName,
    user?.phone,
  ])

  useEffect(() => {
    void loadInitial()
  }, [loadInitial])

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  // Auto-fill when linking an AVAILABLE room
  function handleSelectRoom(nextRoomId: string) {
    setRoomId(nextRoomId)
    clearFieldError('roomId')
    if (!nextRoomId) return
    const found = eligibleRooms.find((r) => String(r.id) === nextRoomId)
    if (!found) return
    setPrice(String(found.monthlyRent))
    clearFieldError('price')
    if (found.area !== null) {
      setArea(String(found.area))
      clearFieldError('area')
    }
    setStreetDetail(found.houseAddress)
    clearFieldError('streetDetail')
    if (!title.trim()) {
      setTitle(`Cho thuê phòng ${found.roomNumber} — ${found.houseName}`)
      clearFieldError('title')
    }
    if (found.photoUrls && found.photoUrls.length > 0 && photos.length === 0) {
      setPhotos(found.photoUrls.slice(0, 10))
      clearFieldError('photos')
    }
  }

  const composedLocation = useMemo(() => {
    const detail = streetDetail.trim()
    if (!detail) return districtName ? `${districtName}, TP.HCM` : ''
    if (districtName && !detail.toLowerCase().includes(districtName.toLowerCase())) {
      return `${detail}, ${districtName}, TP.HCM`
    }
    return detail
  }, [streetDetail, districtName])

  const selectedDistrictCoords = useMemo(() => {
    const found = districts.find((d) => d.name === districtName)
    return found ? { lat: found.centerLat, lng: found.centerLng } : null
  }, [districts, districtName])

  function toggleAmenity(item: string) {
    setSelectedAmenities((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    )
  }

  async function handleUploadFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setError(null)

    const remainingSlots = Math.max(0, 10 - photos.length)
    if (remainingSlots === 0) {
      setFieldErrors((prev) => ({ ...prev, photos: 'Mỗi bài đăng chỉ cho phép tối đa 10 ảnh.' }))
      return
    }

    const toRead = files.slice(0, remainingSlots)
    const encodedList: string[] = []

    for (const file of toRead) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setFieldErrors((prev) => ({
          ...prev,
          photos: `Tệp "${file.name}" không đúng định dạng JPEG, PNG hoặc WebP.`,
        }))
        continue
      }
      if (file.size > 1_450_000) {
        setFieldErrors((prev) => ({
          ...prev,
          photos: `Tệp "${file.name}" vượt quá giới hạn 1.45MB mỗi ảnh.`,
        }))
        continue
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'))
        reader.readAsDataURL(file)
      })
      if (dataUrl) encodedList.push(dataUrl)
    }

    if (encodedList.length > 0) {
      setPhotos((prev) => [...prev, ...encodedList].slice(0, 10))
      clearFieldError('photos')
    }
    e.target.value = ''
  }

  function handleAddPhotoUrl(url: string) {
    const trimmed = url.trim()
    if (!trimmed) return
    if (photos.length >= 10) {
      setFieldErrors((prev) => ({ ...prev, photos: 'Tối đa 10 ảnh cho mỗi bài đăng.' }))
      return
    }
    const isHttp = /^https?:\/\/[^\s<>"{}|\\^`[\]]+$/i.test(trimmed)
    const isLocal = /^\/images\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)
    const isSynced = /^\/api\/v1\/posts\/room-photos\/[1-9]\d*$/.test(trimmed)
    if (!isHttp && !isLocal && !isSynced) {
      setFieldErrors((prev) => ({
        ...prev,
        photos: 'Đường dẫn ảnh phải bắt đầu bằng https:// hoặc chọn ảnh mẫu hợp lệ.',
      }))
      return
    }
    if (!photos.includes(trimmed)) {
      setPhotos((prev) => [...prev, trimmed])
    }
    clearFieldError('photos')
    setCustomPhotoUrl('')
  }

  function collectStepFieldErrors(targetStep: number, forPublish = false): Record<string, string> {
    const errs: Record<string, string> = {}

    if (targetStep === 1) {
      if (postType === 'FOR_RENT' && !canPostForRentInActiveRole) {
        errs.postType = 'Chỉ vai trò Chủ trọ hoặc Cộng tác viên mới được đăng tin Cho thuê phòng.'
      }
      if (postType === 'FOR_RENT' && isCollaboratorOnlyContext && !roomId) {
        errs.roomId = 'Cộng tác viên bắt buộc chọn một phòng trống trong nguồn phòng đã được Chủ trọ cấp quyền.'
      }
      if (!streetDetail.trim() || streetDetail.trim().length < 3) {
        errs.streetDetail = 'Vui lòng nhập tên đường / phường / địa chỉ phòng trọ (tối thiểu 3 ký tự).'
      }
    }

    if (targetStep === 2) {
      if (title.trim().length < 5 || title.trim().length > 150) {
        errs.title = 'Tiêu đề tin đăng phải từ 5 đến 150 ký tự.'
      }
      if (postType === 'FOR_RENT') {
        const p = Number(price)
        if (!price.trim() || !Number.isFinite(p) || p <= 0) {
          errs.price = 'Vui lòng nhập giá thuê hàng tháng lớn hơn 0.'
        } else if (p > 1_000_000_000) {
          errs.price = 'Giá thuê vượt quá giới hạn cho phép (tối đa 1.000.000.000 đ).'
        }
        if (area.trim() !== '') {
          const a = Number(area)
          if (!Number.isFinite(a) || a <= 0 || a > 10_000) {
            errs.area = 'Diện tích phải lớn hơn 0 và không vượt quá 10.000 m².'
          }
        }
        if (depositAmount.trim() !== '') {
          const d = Number(depositAmount)
          if (!Number.isFinite(d) || d < 0 || d > 1_000_000_000) {
            errs.depositAmount = 'Tiền đặt cọc phải từ 0 đến 1.000.000.000 đ.'
          }
        }
      }
      if (postType === 'ROOMMATE') {
        if (content.trim().length < 10) {
          errs.content = 'Bài tìm người ở ghép cần mô tả chi tiết tối thiểu 10 ký tự.'
        }
        if (shareScope.trim().length < 3) {
          errs.shareScope = 'Vui lòng nhập phạm vi chia sẻ phòng / chi phí (tối thiểu 3 ký tự).'
        }
      }
      if (postType === 'REVIEW' && content.trim().length < 20) {
        errs.content = 'Bài đánh giá khu trọ cần nội dung tối thiểu 20 ký tự.'
      }
    }

    if (targetStep === 3) {
      if (postType === 'FOR_RENT' && (forPublish || photos.length === 0)) {
        if (photos.length === 0) {
          errs.photos = 'Vui lòng tải lên hoặc chọn ít nhất 1 hình ảnh của phòng trọ.'
        }
      }
    }

    if (targetStep === 4 && videoUrl.trim()) {
      const ok =
        /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\/.+/i.test(videoUrl.trim()) ||
        /^https?:\/\/.+\.(mp4|webm)(\?.*)?$/i.test(videoUrl.trim())
      if (!ok) {
        errs.videoUrl = 'Đường dẫn Video phải là liên kết YouTube, Vimeo hoặc tệp .mp4 / .webm (https://...).'
      }
    }

    if (targetStep === 5) {
      if (contactName.trim() && contactName.trim().length < 2) {
        errs.contactName = 'Tên người phụ trách phải có ít nhất 2 ký tự.'
      }
      const cleanedPhone = contactPhone.trim().replace(/\s+/g, '')
      if (cleanedPhone && !/^[0-9+]{9,15}$/.test(cleanedPhone)) {
        errs.contactPhone = 'Số điện thoại liên hệ phải gồm từ 9 đến 15 chữ số.'
      }
    }

    return errs
  }

  function goNext() {
    const errs = collectStepFieldErrors(step, false)
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setError(Object.values(errs)[0])
      return
    }
    setFieldErrors({})
    setError(null)
    setStep((s) => Math.min(6, s + 1))
  }

  function goBack() {
    setError(null)
    setStep((s) => Math.max(1, s - 1))
  }

  async function handleSavePost(publishImmediately: boolean) {
    // Synchronous mutex prevents rapid double-click creating duplicate rows
    if (submitLockRef.current || submitting) return

    for (let s = 1; s <= 5; s += 1) {
      // Allow saving a DRAFT without photos if user hasn't picked photos yet, but require photos on Publish
      if (s === 3 && !publishImmediately) continue
      const errs = collectStepFieldErrors(s, publishImmediately)
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs)
        setStep(s)
        setError(Object.values(errs)[0])
        return
      }
    }

    submitLockRef.current = true
    setSubmitting(true)
    setFieldErrors({})
    setError(null)
    setNotice(null)

    try {
      const payload: Record<string, unknown> = {
        type: postType,
        roleContext: activeRole,
        requirePhotos: publishImmediately && postType === 'FOR_RENT',
        roomId: postType === 'FOR_RENT' && roomId ? Number(roomId) : null,
        title: title.trim(),
        content: content.trim() || title.trim(),
        location: composedLocation,
        latitude: selectedDistrictCoords?.lat ?? null,
        longitude: selectedDistrictCoords?.lng ?? null,
        blurLocation,
        roomType: postType === 'FOR_RENT' ? roomType : null,
        price: price.trim() !== '' ? Number(price) : null,
        area: area.trim() !== '' ? Number(area) : null,
        depositAmount: depositAmount.trim() !== '' ? Number(depositAmount) : null,
        minLeaseMonths: minLeaseMonths.trim() !== '' ? Number(minLeaseMonths) : null,
        noticeDays: noticeDays.trim() !== '' ? Number(noticeDays) : null,
        amenities: selectedAmenities,
        photos,
        videoUrl: videoUrl.trim() || null,
        contactName: contactName.trim() || null,
        contactPhone: contactPhone.trim().replace(/\s+/g, '') || null,
        shareScope: postType === 'ROOMMATE' ? shareScope.trim() : null,
        rating: postType === 'REVIEW' ? Number(rating) : null,
      }

      const targetPostId = persistedPostId || (isEditMode && editPostId ? editPostId : null)
      const saved = targetPostId
        ? await updatePostApi(targetPostId, payload)
        : await createPostApi(payload)

      setPersistedPostId(saved.id)

      if (publishImmediately) {
        await publishPostApi(saved.id)
        setNotice(
          postType === 'REVIEW'
            ? 'Đã gửi bài đánh giá! Bài REVIEW đang ở trạng thái Chờ kiểm duyệt (PENDING_REVIEW) theo đúng quy trình.'
            : 'Đã xuất bản tin đăng thành công lên Marketplace!'
        )
        setTimeout(() => {
          navigate('/account/posts')
        }, 700)
      } else {
        setNotice(`Đã lưu Bản nháp #${saved.id} vào MySQL thành công.`)
        if (!isEditMode) {
          navigate(`/account/posts/${saved.id}/edit?saved=draft`, { replace: true })
        }
      }
    } catch (err: any) {
      setError(formatHttpPostingError(err))
    } finally {
      setSubmitting(false)
      submitLockRef.current = false
    }
  }

  // =========================================================================
  // CASE 1: PURE ADMIN ACCOUNT (NO POSTING ROLE IN BUSINESS_RULES)
  // =========================================================================
  if (isAdminOnly) {
    return (
      <Layout
        breadcrumbs={[
          { label: 'Trung tâm tài khoản', to: '/dashboard' },
          { label: 'Phân quyền đăng tin' },
        ]}
      >
        <section className="p-4 sm:p-6 lg:p-10 max-w-2xl mx-auto">
          <Card className="!p-6 sm:!p-8 border-amber-200">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge label="Quy tắc phân quyền hệ thống" variant="warning" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                Vai trò Quản trị viên (ADMIN) không trực tiếp đăng tin
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Theo quy tắc phân quyền của TrọMate, tài khoản <strong>ADMIN</strong> chuyên trách kiểm duyệt báo cáo vi phạm, xác minh nguồn dữ liệu, quản lý người dùng và nhật ký Audit — không trực tiếp đứng tên đăng tin cho thuê để đảm bảo tính khách quan kiểm duyệt.
              </p>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1">
                <p className="font-bold text-slate-900">Hướng dẫn sử dụng vai trò được cấp phép:</p>
                <p>• Đăng tin Cho thuê phòng: sử dụng tài khoản có vai trò <strong>Chủ trọ (LANDLORD)</strong> hoặc <strong>Cộng tác viên (COLLABORATOR)</strong> đã được chủ trọ cấp quyền.</p>
                <p>• Nếu một người dùng kiêm nhiều công việc, bạn có thể gán đa vai trò tại trang <strong>Người dùng & Đa vai trò</strong>.</p>
              </div>
              <div className="pt-2 flex flex-wrap gap-2.5">
                <Link
                  to="/admin/moderation"
                  className="inline-flex items-center justify-center rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white px-4 py-2.5 text-sm font-semibold transition-colors"
                >
                  Về Hàng đợi kiểm duyệt
                </Link>
                <Link
                  to="/admin/users"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-4 py-2.5 text-sm font-semibold transition-colors"
                >
                  Quản lý vai trò người dùng
                </Link>
              </div>
            </div>
          </Card>
        </section>
      </Layout>
    )
  }

  // =========================================================================
  // CASE 2: MULTI-ROLE ADMIN CURRENTLY IN ADMIN WORKSPACE CONTEXT
  // =========================================================================
  if (isInAdminContext && postingRoles.length > 0) {
    return (
      <Layout
        breadcrumbs={[
          { label: 'Trung tâm tài khoản', to: '/dashboard' },
          { label: 'Chuyển vai trò đăng tin' },
        ]}
      >
        <section className="p-4 sm:p-6 lg:p-10 max-w-2xl mx-auto">
          <Card className="!p-6 sm:!p-8 border-cyan-200">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheckIcon className="w-5 h-5 text-cyan-700" />
                <Badge label="Tài khoản Đa vai trò" variant="cyan" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                Vui lòng chuyển sang vai trò được cấp phép trước khi đăng tin
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Bạn đang ở ngữ cảnh <strong>Quản trị viên (ADMIN)</strong>. Để hệ thống kiểm tra đúng quyền sở hữu khu trọ hoặc nguồn phòng cộng tác viên (không dùng quyền Admin bỏ qua điều kiện nghiệp vụ), hãy chọn vai trò đăng tin của bạn bên dưới:
              </p>
              <div className="flex flex-wrap gap-2.5 pt-2">
                {postingRoles.map((r) => (
                  <Button key={r} onClick={() => auth.setActiveRole(r)}>
                    Chuyển sang {ROLE_META[r]?.label || r}
                  </Button>
                ))}
              </div>
            </div>
          </Card>
        </section>
      </Layout>
    )
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Danh sách tin đăng', to: '/account/posts' },
        { label: persistedPostId ? `Chỉnh sửa tin #${persistedPostId}` : 'Đăng tin mới (Wizard)' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {persistedPostId ? `Chỉnh sửa tin đăng #${persistedPostId}` : 'Đăng tin phòng trọ chuyên nghiệp'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Vai trò đăng tin hiện tại: <strong className="text-[#0F2942]">{ROLE_META[activeRole]?.shortLabel}</strong> · Hoàn tất từng bước, lưu nháp an toàn và xem trước trước khi xuất bản.
            </p>
          </div>
          <Link
            to="/account/posts"
            className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            ← Quay lại danh sách tin
          </Link>
        </div>

        {/* 6-Step Progress Bar */}
        <ol
          aria-label="Tiến độ các bước đăng tin"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
        >
          {WIZARD_STEPS.map((s) => {
            const isCurrent = step === s.id
            const isDone = step > s.id
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (s.id <= step) {
                      setError(null)
                      setStep(s.id)
                    }
                  }}
                  className={`w-full text-left rounded-2xl border p-2.5 transition-all ${
                    isCurrent
                      ? 'bg-[#0F2942] text-white border-[#0F2942] shadow-sm'
                      : isDone
                        ? 'bg-cyan-50 border-cyan-300 text-[#0F2942]'
                        : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-cyan-400 text-[#091A2B]'
                          : isDone
                            ? 'bg-cyan-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isDone ? '✓' : s.id}
                    </span>
                    <span className="truncate">{s.title}</span>
                  </div>
                  <p
                    className={`text-[10px] mt-1 truncate ${
                      isCurrent ? 'text-cyan-200' : 'text-slate-400'
                    }`}
                  >
                    {s.desc}
                  </p>
                </button>
              </li>
            )
          })}
        </ol>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800"
          >
            {notice}
          </div>
        )}

        {loadingInit ? (
          <Card className="space-y-3">
            <Skeleton height={36} width="50%" />
            <Skeleton height={120} width="100%" />
          </Card>
        ) : (
          <Card className="!p-5 sm:!p-7 space-y-5">
            {/* STEP 1: KHU VỰC & LIÊN KẾT PHÒNG */}
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Bước 1/6 — Chọn loại tin & Khu vực</h2>

                <div className="form-group">
                  <label htmlFor="wiz-type" className="label">
                    Chuyên mục đăng tin *
                  </label>
                  <select
                    id="wiz-type"
                    value={postType}
                    disabled={Boolean(persistedPostId)}
                    onChange={(e) => {
                      setPostType(e.target.value as PostType)
                      clearFieldError('postType')
                    }}
                    className="input-field"
                  >
                    {canPostForRentInActiveRole && (
                      <option value="FOR_RENT">Cho thuê phòng trọ / căn hộ mini</option>
                    )}
                    <option value="ROOMMATE">Tìm người ở ghép chia sẻ chi phí</option>
                    <option value="REVIEW">Review / Đánh giá thực tế khu trọ (qua kiểm duyệt)</option>
                  </select>
                  {fieldErrors.postType && (
                    <p className="text-xs font-semibold text-rose-600 mt-1">{fieldErrors.postType}</p>
                  )}
                </div>

                {postType === 'FOR_RENT' && !persistedPostId && (
                  <div className="form-group">
                    <label htmlFor="wiz-room" className="label">
                      {isCollaboratorOnlyContext
                        ? 'Chọn phòng trống được Chủ trọ cấp quyền (bắt buộc với CTV) *'
                        : 'Liên kết với phòng trống trong hệ thống (khuyến nghị để đồng bộ tự động)'}
                    </label>
                    <select
                      id="wiz-room"
                      value={roomId}
                      onChange={(e) => handleSelectRoom(e.target.value)}
                      className={`input-field ${fieldErrors.roomId ? 'border-rose-500' : ''}`}
                    >
                      <option value="">
                        {isCollaboratorOnlyContext
                          ? '-- Chọn phòng trống trong kho được cấp phép --'
                          : '-- Đăng tin độc lập (không gắn mã phòng) --'}
                      </option>
                      {eligibleRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.houseName} · Phòng {r.roomNumber} ({r.monthlyRent.toLocaleString('vi-VN')} đ/tháng
                          {r.area ? ` · ${r.area}m²` : ''})
                        </option>
                      ))}
                    </select>
                    {fieldErrors.roomId && (
                      <p id="wiz-room-error" className="text-xs font-semibold text-rose-600 mt-1">
                        {fieldErrors.roomId}
                      </p>
                    )}
                    {isCollaboratorOnlyContext && eligibleRooms.length === 0 ? (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 mt-1.5">
                        Bạn chưa có phòng trống nào được Chủ trọ cấp quyền ACTIVE. Vui lòng kiểm tra lời mời hợp tác tại trang{' '}
                        <Link to="/account/referrals" className="font-bold underline">
                          Giới thiệu & Cộng tác viên
                        </Link>
                        .
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Chỉ các phòng đang ở trạng thái AVAILABLE, không bị ẩn và chưa có hợp đồng ACTIVE mới xuất hiện trong danh sách.
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group">
                    <label htmlFor="wiz-district" className="label">
                      Quận / Huyện / Khu vực TP.HCM *
                    </label>
                    <select
                      id="wiz-district"
                      value={districtName}
                      onChange={(e) => setDistrictName(e.target.value)}
                      className="input-field"
                    >
                      {(districts.length > 0
                        ? districts.map((d) => d.name)
                        : [
                            'Quận 1',
                            'Quận 3',
                            'Quận 7',
                            'Quận 10',
                            'Bình Thạnh',
                            'TP Thủ Đức',
                            'Gò Vấp',
                            'Tân Bình',
                            'Phú Nhuận',
                          ]
                      ).map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="wiz-street" className="label">
                      Tên đường / Phường / Khu dân cư *
                    </label>
                    <input
                      id="wiz-street"
                      type="text"
                      maxLength={200}
                      placeholder="VD: Nguyễn Thị Thập, Phường Tân Phong"
                      value={streetDetail}
                      onChange={(e) => {
                        setStreetDetail(e.target.value)
                        clearFieldError('streetDetail')
                      }}
                      className={`input-field ${fieldErrors.streetDetail ? 'border-rose-500' : ''}`}
                    />
                    {fieldErrors.streetDetail && (
                      <p id="wiz-street-error" className="text-xs font-semibold text-rose-600 mt-1">
                        {fieldErrors.streetDetail}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700">
                    <span className="inline-flex items-center gap-1 font-bold text-[#0F2942]">
                      <MapPinIcon className="w-4 h-4 text-cyan-700" />
                      <span>Địa chỉ hiển thị:</span>
                    </span>{' '}
                    {composedLocation || 'Chưa nhập'}
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={blurLocation}
                      onChange={(e) => setBlurLocation(e.target.checked)}
                      className="rounded border-slate-300 text-cyan-600"
                    />
                    <span>Làm mờ tọa độ ~180m bảo vệ riêng tư chủ nhà</span>
                  </label>
                </div>
              </div>
            )}

            {/* STEP 2: THÔNG TIN CHI TIẾT */}
            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Bước 2/6 — Thông tin chi tiết & Chi phí</h2>

                <div className="form-group">
                  <label htmlFor="wiz-title" className="label">
                    Tiêu đề bài đăng (5–150 ký tự) *
                  </label>
                  <input
                    id="wiz-title"
                    type="text"
                    required
                    minLength={5}
                    maxLength={150}
                    placeholder="VD: Cho thuê Studio ban công thoáng mát gần ĐH Tôn Đức Thắng Quận 7"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value)
                      clearFieldError('title')
                    }}
                    className={`input-field ${fieldErrors.title ? 'border-rose-500' : ''}`}
                  />
                  {fieldErrors.title && (
                    <p id="wiz-title-error" className="text-xs font-semibold text-rose-600 mt-1">
                      {fieldErrors.title}
                    </p>
                  )}
                </div>

                {postType === 'FOR_RENT' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="form-group">
                        <label htmlFor="wiz-roomtype" className="label">
                          Loại hình phòng
                        </label>
                        <select
                          id="wiz-roomtype"
                          value={roomType}
                          onChange={(e) => setRoomType(e.target.value)}
                          className="input-field"
                        >
                          {ROOM_TYPES.map((rt) => (
                            <option key={rt} value={rt}>
                              {rt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label htmlFor="wiz-price" className="label">
                          Giá thuê / tháng (VND) *
                        </label>
                        <input
                          id="wiz-price"
                          type="number"
                          min={100000}
                          step={50000}
                          placeholder="VD: 4500000"
                          value={price}
                          onChange={(e) => {
                            setPrice(e.target.value)
                            clearFieldError('price')
                          }}
                          className={`input-field ${fieldErrors.price ? 'border-rose-500' : ''}`}
                        />
                        {fieldErrors.price && (
                          <p id="wiz-price-error" className="text-xs font-semibold text-rose-600 mt-1">
                            {fieldErrors.price}
                          </p>
                        )}
                      </div>

                      <div className="form-group">
                        <label htmlFor="wiz-area" className="label">
                          Diện tích (m²)
                        </label>
                        <input
                          id="wiz-area"
                          type="number"
                          min={1}
                          step={0.5}
                          placeholder="VD: 25"
                          value={area}
                          onChange={(e) => {
                            setArea(e.target.value)
                            clearFieldError('area')
                          }}
                          className={`input-field ${fieldErrors.area ? 'border-rose-500' : ''}`}
                        />
                        {fieldErrors.area && (
                          <p id="wiz-area-error" className="text-xs font-semibold text-rose-600 mt-1">
                            {fieldErrors.area}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="form-group">
                        <label htmlFor="wiz-deposit" className="label">
                          Tiền đặt cọc (VND — phục vụ TrueRent)
                        </label>
                        <input
                          id="wiz-deposit"
                          type="number"
                          min={0}
                          step={100000}
                          placeholder="VD: 4500000"
                          value={depositAmount}
                          onChange={(e) => {
                            setDepositAmount(e.target.value)
                            clearFieldError('depositAmount')
                          }}
                          className={`input-field ${fieldErrors.depositAmount ? 'border-rose-500' : ''}`}
                        />
                        {fieldErrors.depositAmount && (
                          <p className="text-xs font-semibold text-rose-600 mt-1">
                            {fieldErrors.depositAmount}
                          </p>
                        )}
                      </div>
                      <div className="form-group">
                        <label htmlFor="wiz-lease" className="label">
                          Hợp đồng tối thiểu (tháng)
                        </label>
                        <input
                          id="wiz-lease"
                          type="number"
                          min={1}
                          max={120}
                          value={minLeaseMonths}
                          onChange={(e) => setMinLeaseMonths(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="wiz-notice" className="label">
                          Báo trước khi trả phòng (ngày)
                        </label>
                        <input
                          id="wiz-notice"
                          type="number"
                          min={0}
                          max={365}
                          value={noticeDays}
                          onChange={(e) => setNoticeDays(e.target.value)}
                          className="input-field"
                        />
                      </div>
                    </div>
                  </>
                )}

                {postType === 'ROOMMATE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="form-group">
                      <label htmlFor="wiz-share" className="label">
                        Phạm vi chia sẻ phòng & chi phí *
                      </label>
                      <input
                        id="wiz-share"
                        type="text"
                        placeholder="VD: Ở ghép tối đa 2 nam, chia đôi tiền phòng & điện nước"
                        value={shareScope}
                        onChange={(e) => {
                          setShareScope(e.target.value)
                          clearFieldError('shareScope')
                        }}
                        className={`input-field ${fieldErrors.shareScope ? 'border-rose-500' : ''}`}
                      />
                      {fieldErrors.shareScope && (
                        <p className="text-xs font-semibold text-rose-600 mt-1">{fieldErrors.shareScope}</p>
                      )}
                    </div>
                    <div className="form-group">
                      <label htmlFor="wiz-rm-price" className="label">
                        Chi phí dự kiến mỗi người (VND/tháng)
                      </label>
                      <input
                        id="wiz-rm-price"
                        type="number"
                        min={0}
                        placeholder="VD: 2200000"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className="input-field"
                      />
                    </div>
                  </div>
                )}

                {postType === 'REVIEW' && (
                  <div className="form-group max-w-xs">
                    <label htmlFor="wiz-rating" className="label">
                      Điểm đánh giá thực tế (1–5 sao) *
                    </label>
                    <select
                      id="wiz-rating"
                      value={rating}
                      onChange={(e) => setRating(e.target.value)}
                      className="input-field"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} sao
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <span className="label block mb-2">Tiện ích có sẵn</span>
                  <div className="flex flex-wrap gap-2">
                    {AMENITY_OPTIONS.map((am) => {
                      const active = selectedAmenities.includes(am)
                      return (
                        <button
                          key={am}
                          type="button"
                          onClick={() => toggleAmenity(am)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#0F2942] text-white border-[#0F2942]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-cyan-400'
                          }`}
                        >
                          {active ? `✓ ${am}` : am}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="wiz-content" className="label">
                    Mô tả chi tiết {postType !== 'FOR_RENT' ? '*' : ''}
                  </label>
                  <textarea
                    id="wiz-content"
                    rows={5}
                    maxLength={4000}
                    placeholder="Mô tả rõ không gian phòng, nội thất, biểu giá điện nước, chỗ để xe, khu vực xung quanh..."
                    value={content}
                    onChange={(e) => {
                      setContent(e.target.value)
                      clearFieldError('content')
                    }}
                    className={`input-field ${fieldErrors.content ? 'border-rose-500' : ''}`}
                  />
                  {fieldErrors.content && (
                    <p id="wiz-content-error" className="text-xs font-semibold text-rose-600 mt-1">
                      {fieldErrors.content}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: HÌNH ẢNH */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">
                    Bước 3/6 — Hình ảnh phòng trọ ({photos.length}/10) {postType === 'FOR_RENT' ? '*' : ''}
                  </h2>
                  {photos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPhotos([])}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Xóa tất cả ảnh
                    </button>
                  )}
                </div>

                {/* Upload from computer */}
                <div
                  className={`rounded-2xl border-2 border-dashed p-5 text-center space-y-2 ${
                    fieldErrors.photos
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-cyan-300 bg-cyan-50/40'
                  }`}
                >
                  <PhotoIcon className="w-8 h-8 text-cyan-700 mx-auto" />
                  <p className="text-sm font-bold text-slate-900">
                    Tải ảnh chụp thực tế từ máy tính / điện thoại
                  </p>
                  <p className="text-xs text-slate-500">
                    Hỗ trợ JPEG, PNG, WebP (tối đa 1.45MB/ảnh, lưu an toàn trên cột MEDIUMTEXT MySQL, tối đa 10 ảnh).
                  </p>
                  <div>
                    <label
                      htmlFor="wiz-photo-upload"
                      className="inline-flex items-center justify-center rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white text-xs font-bold px-4 py-2.5 cursor-pointer transition-colors"
                    >
                      Chọn tệp hình ảnh...
                    </label>
                    <input
                      id="wiz-photo-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(e) => void handleUploadFiles(e)}
                      className="sr-only"
                    />
                  </div>
                </div>

                {fieldErrors.photos && (
                  <p id="wiz-photos-error" className="text-xs font-semibold text-rose-600">
                    {fieldErrors.photos}
                  </p>
                )}

                {/* Add via URL or internal legal presets */}
                <div className="space-y-2">
                  <label htmlFor="wiz-photo-url" className="label">
                    Hoặc dán đường dẫn ảnh (https://...) / chọn ảnh minh họa nội bộ hợp lệ:
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="wiz-photo-url"
                      type="text"
                      placeholder="https://example.com/room.jpg"
                      value={customPhotoUrl}
                      onChange={(e) => setCustomPhotoUrl(e.target.value)}
                      className="input-field flex-1"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => handleAddPhotoUrl(customPhotoUrl)}
                    >
                      Thêm URL
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {LEGAL_SAMPLE_PHOTOS.map((sp) => (
                      <button
                        key={sp.url}
                        type="button"
                        onClick={() => handleAddPhotoUrl(sp.url)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
                      >
                        + {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Photo thumbnails grid */}
                {photos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {photos.map((url, idx) => (
                      <div
                        key={`${idx}-${url.slice(0, 32)}`}
                        className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-4/3 group"
                      >
                        <img src={url} alt={`Ảnh ${idx + 1}`} className="w-full h-full object-cover" />
                        {idx === 0 && (
                          <span className="absolute top-1.5 left-1.5 rounded-md bg-[#0F2942] text-white text-[10px] font-bold px-2 py-0.5">
                            Ảnh bìa
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Xóa ảnh ${idx + 1}`}
                          className="absolute top-1.5 right-1.5 rounded-full bg-rose-600 text-white w-6 h-6 text-xs font-bold flex items-center justify-center"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: VIDEO */}
            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Bước 4/6 — Video quay thực tế (Tùy chọn)</h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Thêm liên kết video quay thực tế không gian phòng từ YouTube, Vimeo hoặc tệp `.mp4` / `.webm` để tăng độ tin cậy cho người tìm trọ.
                </p>

                <div className="form-group">
                  <label htmlFor="wiz-video" className="label">
                    Đường dẫn Video (https://youtube.com/..., https://youtu.be/..., hoặc .mp4)
                  </label>
                  <input
                    id="wiz-video"
                    type="url"
                    maxLength={500}
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value)
                      clearFieldError('videoUrl')
                    }}
                    className={`input-field ${fieldErrors.videoUrl ? 'border-rose-500' : ''}`}
                  />
                  {fieldErrors.videoUrl && (
                    <p id="wiz-video-error" className="text-xs font-semibold text-rose-600 mt-1">
                      {fieldErrors.videoUrl}
                    </p>
                  )}
                </div>

                {videoUrl.trim() && !fieldErrors.videoUrl && (
                  <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3.5 text-xs text-cyan-950">
                    Video đã gắn: <strong>{videoUrl.trim()}</strong>
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: LIÊN HỆ */}
            {step === 5 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Bước 5/6 — Thông tin liên hệ tiếp khách</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="form-group">
                    <label htmlFor="wiz-cname" className="label">
                      Tên người phụ trách hiển thị
                    </label>
                    <input
                      id="wiz-cname"
                      type="text"
                      maxLength={100}
                      value={contactName}
                      onChange={(e) => {
                        setContactName(e.target.value)
                        clearFieldError('contactName')
                      }}
                      className={`input-field ${fieldErrors.contactName ? 'border-rose-500' : ''}`}
                    />
                    {fieldErrors.contactName && (
                      <p className="text-xs font-semibold text-rose-600 mt-1">{fieldErrors.contactName}</p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="wiz-cphone" className="label">
                      Số điện thoại quản lý nội bộ
                    </label>
                    <input
                      id="wiz-cphone"
                      type="tel"
                      maxLength={15}
                      placeholder="VD: 0901234567"
                      value={contactPhone}
                      onChange={(e) => {
                        setContactPhone(e.target.value)
                        clearFieldError('contactPhone')
                      }}
                      className={`input-field ${fieldErrors.contactPhone ? 'border-rose-500' : ''}`}
                    />
                    {fieldErrors.contactPhone && (
                      <p id="wiz-cphone-error" className="text-xs font-semibold text-rose-600 mt-1">
                        {fieldErrors.contactPhone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-900">Bảo vệ quyền riêng tư:</strong> Số điện thoại quản lý được lưu trong hồ sơ tin đăng của riêng bạn và không công khai tràn lan cho bot thu thập dữ liệu. Người tìm trọ liên hệ trực tiếp qua <strong>Hộp thư Chat thời gian thực</strong> hoặc <strong>Đặt lịch hẹn xem phòng</strong> ngay trên bài đăng.
                </div>
              </div>
            )}

            {/* STEP 6: XEM TRƯỚC & XUẤT BẢN */}
            {step === 6 && (
              <div className="space-y-5">
                <div className="flex items-center gap-2">
                  <CheckCircleIcon className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Bước 6/6 — Xem trước bản tin trước khi lưu hoặc xuất bản
                  </h2>
                </div>

                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  {photos[0] && (
                    <div className="h-52 bg-slate-200 overflow-hidden">
                      <img src={photos[0]} alt="Xem trước ảnh bìa" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        label={
                          postType === 'FOR_RENT'
                            ? 'Cho thuê phòng'
                            : postType === 'ROOMMATE'
                              ? 'Tìm ở ghép'
                              : 'Review khu trọ'
                        }
                        variant="cyan"
                      />
                      {roomType && postType === 'FOR_RENT' && (
                        <Badge label={roomType} variant="neutral" />
                      )}
                      {postType === 'REVIEW' && (
                        <Badge label="Qua kiểm duyệt Admin (PENDING_REVIEW)" variant="warning" />
                      )}
                    </div>

                    <h3 className="text-xl font-bold text-slate-900">{title || '(Chưa có tiêu đề)'}</h3>

                    <div className="flex flex-wrap gap-4 text-sm text-slate-700">
                      {price && (
                        <span>
                          Giá: <strong className="text-cyan-700">{Number(price).toLocaleString('vi-VN')} đ/tháng</strong>
                        </span>
                      )}
                      {area && (
                        <span>
                          Diện tích: <strong>{area} m²</strong>
                        </span>
                      )}
                      {depositAmount && (
                        <span>
                          Cọc: <strong>{Number(depositAmount).toLocaleString('vi-VN')} đ</strong>
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600">
                      Địa chỉ: <strong>{composedLocation}</strong> ({photos.length} ảnh
                      {videoUrl.trim() ? ' · 1 video đính kèm' : ''})
                    </p>

                    {selectedAmenities.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedAmenities.map((am) => (
                          <span
                            key={am}
                            className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {am}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="text-sm text-slate-700 whitespace-pre-line pt-2 border-t border-slate-200">
                      {content || title}
                    </p>

                    <p className="text-xs text-slate-500">
                      Người liên hệ: <strong>{contactName || user?.fullName}</strong>
                      {contactPhone ? ` · SĐT quản lý: ${contactPhone}` : ''}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Wizard Footer Navigation */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                {step > 1 && (
                  <Button type="button" variant="secondary" onClick={goBack} disabled={submitting}>
                    <span className="inline-flex items-center gap-1">
                      <ChevronLeftIcon className="w-4 h-4" />
                      <span>Quay lại</span>
                    </span>
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5">
                {step < 6 ? (
                  <Button type="button" onClick={goNext}>
                    <span className="inline-flex items-center gap-1">
                      <span>Tiếp tục bước {step + 1}</span>
                      <ChevronRightIcon className="w-4 h-4" />
                    </span>
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      loading={submitting}
                      disabled={submitting}
                      onClick={() => void handleSavePost(false)}
                    >
                      Lưu bản nháp
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      loading={submitting}
                      disabled={submitting}
                      onClick={() => void handleSavePost(true)}
                    >
                      {persistedPostId ? 'Cập nhật & Xuất bản' : 'Lưu & Xuất bản ngay'}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        )}
      </div>
    </Layout>
  )
}
