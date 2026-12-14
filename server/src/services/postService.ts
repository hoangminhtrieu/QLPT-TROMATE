import { spatialBoundingBox } from '../utils/geo.js'
import { isDemoModeEnabled } from '../utils/demoMode.js'
import {
  detectHcmcAreaFromLocation,
  HCMC_AREAS,
  resolveHcmcRegionTokens,
} from '../utils/hcmcAreas.js'
import { Prisma, PrismaClient } from '@prisma/client'
import {
  autoRevokePostVerifications,
  buildBatchTrustSummaries,
  CompactTrustSummary,
  VerificationType,
} from './trustPassportService.js'

const prisma = new PrismaClient()

export const POST_TYPES = ['FOR_RENT', 'ROOMMATE', 'REVIEW'] as const
export type PostType = (typeof POST_TYPES)[number]

export const POST_STATUSES = ['DRAFT', 'PUBLISHED', 'HIDDEN', 'CLOSED', 'RENTED'] as const
export type PostStatus = (typeof POST_STATUSES)[number]

export const MODERATION_STATUSES = ['APPROVED', 'PENDING_REVIEW', 'REJECTED'] as const
export type ModerationStatus = (typeof MODERATION_STATUSES)[number]

export interface PostActor {
  id: number
  roles: string[]
}

export class PostServiceError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function sanitizePlainText(input: string): string {
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/[\s/"']on\w+\s*=/gi, ' ')
    // Any stray angle bracket left after tag stripping (e.g. an unclosed "<img src=x/onerror=...") is removed,
    // so user text can never open an HTML tag when it is rendered or interpolated into markup.
    .replace(/[<>]/g, '')
    .trim()
}

export function validatePhotoUrls(photos: unknown): string[] {
  if (photos === undefined || photos === null) return []
  if (!Array.isArray(photos)) {
    throw new PostServiceError(400, 'INVALID_PHOTOS', 'Danh sách ảnh phải là một mảng hợp lệ')
  }
  if (photos.length > 10) {
    throw new PostServiceError(400, 'TOO_MANY_PHOTOS', 'Tối đa 10 ảnh cho mỗi bài đăng')
  }

  const valid: string[] = []
  for (const raw of photos) {
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new PostServiceError(400, 'INVALID_PHOTO_URL', 'URL ảnh không được rỗng')
    }
    const url = raw.trim()
    const isHttp = /^https?:\/\/[^\s<>"{}|\\^`[\]]+$/i.test(url)
    const isLocalImage = /^\/images\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(url)
    const isSyncedRoomPhoto = /^\/api\/v1\/posts\/room-photos\/[1-9]\d*$/.test(url)
    const isDataImage = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(url)

    if (!isHttp && !isLocalImage && !isSyncedRoomPhoto && !isDataImage) {
      throw new PostServiceError(
        400,
        'INVALID_PHOTO_FORMAT',
        'Ảnh phải là URL http(s), đường dẫn ảnh hệ thống hợp lệ hoặc ảnh base64 (JPEG/PNG/WebP)'
      )
    }
    if (isDataImage && url.length > 2_000_000) {
      throw new PostServiceError(400, 'PHOTO_TOO_LARGE', 'Kích thước ảnh tải lên vượt quá giới hạn 1.5MB')
    }
    if ((isHttp || isLocalImage || isSyncedRoomPhoto) && url.length > 1000) {
      throw new PostServiceError(400, 'PHOTO_URL_TOO_LONG', 'URL ảnh quá dài')
    }
    valid.push(url)
  }
  return valid
}

export function validateVideoUrl(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw !== 'string') {
    throw new PostServiceError(400, 'INVALID_VIDEO_URL', 'Đường dẫn video không hợp lệ')
  }
  const url = raw.trim()
  if (!url) return null
  if (url.length > 500) {
    throw new PostServiceError(400, 'INVALID_VIDEO_URL', 'Đường dẫn video không được vượt quá 500 ký tự')
  }
  const isValidVideo =
    /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\/[^\s<>"{}|\\^`[\]]+$/i.test(url) ||
    /^https?:\/\/[^\s<>"{}|\\^`[\]]+\.(mp4|webm)(\?[^\s<>"{}|\\^`[\]]*)?$/i.test(url)
  if (!isValidVideo) {
    throw new PostServiceError(
      400,
      'INVALID_VIDEO_URL',
      'Video phải là liên kết YouTube, Vimeo hoặc tệp MP4/WebM hợp lệ (https://...)'
    )
  }
  return url
}

function parseContactFields(nameRaw: unknown, phoneRaw: unknown) {
  let contactName: string | null = null
  let contactPhone: string | null = null
  if (nameRaw !== undefined && nameRaw !== null && String(nameRaw).trim() !== '') {
    const cleanedName = sanitizePlainText(String(nameRaw))
    if (cleanedName.length < 2 || cleanedName.length > 100) {
      throw new PostServiceError(400, 'INVALID_CONTACT_NAME', 'Tên liên hệ phải từ 2 đến 100 ký tự')
    }
    contactName = cleanedName
  }
  if (phoneRaw !== undefined && phoneRaw !== null && String(phoneRaw).trim() !== '') {
    const cleanedPhone = sanitizePlainText(String(phoneRaw)).replace(/\s+/g, '')
    if (!/^[0-9+]{9,15}$/.test(cleanedPhone)) {
      throw new PostServiceError(400, 'INVALID_CONTACT_PHONE', 'Số điện thoại liên hệ phải từ 9 đến 15 chữ số')
    }
    contactPhone = cleanedPhone
  }
  return { contactName, contactPhone }
}

function parseOptionalCoordinate(
  value: unknown,
  fieldName: string,
  min: number,
  max: number
): number | null {
  if (value === undefined || value === null || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new PostServiceError(
      400,
      'INVALID_COORDINATES',
      `${fieldName} phải nằm trong khoảng từ ${min} đến ${max}`
    )
  }
  return num
}

function parseOptionalBoundedInt(
  value: unknown,
  fieldName: string,
  min: number,
  max: number
): number | null {
  if (value === undefined || value === null || value === '') return null
  const num = Number(value)
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new PostServiceError(400, 'INVALID_INTEGER', `${fieldName} phải là số nguyên từ ${min} đến ${max}`)
  }
  return num
}

function parseOptionalPositiveDecimal(
  value: unknown,
  fieldName: string,
  maxValue = 1_000_000_000,
  minExclusiveZero = false
): Prisma.Decimal | null {
  if (value === undefined || value === null || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0 || (minExclusiveZero && num <= 0)) {
    throw new PostServiceError(
      400,
      'INVALID_NUMBER',
      minExclusiveZero ? `${fieldName} phải lớn hơn 0` : `${fieldName} phải là số không âm hợp lệ`
    )
  }
  if (num > maxValue) {
    throw new PostServiceError(
      422,
      'VALUE_OUT_OF_RANGE',
      `${fieldName} vượt quá giới hạn cho phép (tối đa ${maxValue.toLocaleString('vi-VN')})`
    )
  }
  return new Prisma.Decimal(num.toFixed(2))
}

function normalizePostingRoles(rawRoles: string[]): Array<'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER' | 'ADMIN'> {
  const out = new Set<'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER' | 'ADMIN'>()
  for (const r of rawRoles || []) {
    const u = String(r || '').trim().toUpperCase()
    if (u === 'CTV' || u === 'COLLABORATOR') out.add('COLLABORATOR')
    else if (u === 'LANDLORD' || u === 'TENANT' || u === 'SEEKER' || u === 'ADMIN') out.add(u)
  }
  return Array.from(out)
}

const inFlightCreateKeys = new Set<string>()

function parseAmenities(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined
  if (!Array.isArray(value)) {
    throw new PostServiceError(400, 'INVALID_AMENITIES', 'Tiện ích phải là danh sách chuỗi')
  }
  return value
    .map((item) => sanitizePlainText(String(item)))
    .filter((item) => item.length > 0)
    .slice(0, 20)
}

async function assertRoomEligibleForPost(
  roomId: number,
  actor: PostActor,
  effectiveRoles?: Array<'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER'>
) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      house: { select: { id: true, ownerId: true, name: true, address: true, status: true } },
    },
  })

  if (!room) {
    throw new PostServiceError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng được liên kết')
  }

  const roles = effectiveRoles ?? normalizePostingRoles(actor.roles).filter((r): r is 'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER' => r !== 'ADMIN')
  // BUSINESS_RULES Section 2: ADMIN never bypasses house ownership or CTV assignment
  const isOwner = roles.includes('LANDLORD') && room.house.ownerId === actor.id
  let isCollaborator = false

  if (!isOwner && roles.includes('COLLABORATOR')) {
    const collab = await prisma.houseCollaborator.findFirst({
      where: { userId: actor.id, houseId: room.houseId, status: 'ACTIVE' },
    })
    isCollaborator = Boolean(collab)
  }

  if (!isOwner && !isCollaborator) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không có quyền đăng tin cho phòng thuộc khu trọ này')
  }

  if (room.house.status !== 'ACTIVE') {
    throw new PostServiceError(400, 'HOUSE_INACTIVE', 'Khu trọ đang ngưng hoạt động, không thể đăng tin công khai')
  }

  if (room.isHidden) {
    throw new PostServiceError(400, 'ROOM_HIDDEN', 'Phòng đang bị ẩn khỏi công khai bởi chủ trọ')
  }

  if (room.status !== 'AVAILABLE') {
    throw new PostServiceError(
      400,
      'ROOM_NOT_AVAILABLE',
      `Phòng hiện ở trạng thái ${room.status}, chỉ phòng AVAILABLE mới được đăng cho thuê`
    )
  }

  // US-127: Reject linking/publishing any room that currently has an ACTIVE contract
  const activeContract = await prisma.contract.findFirst({
    where: { roomId: room.id, status: 'ACTIVE' },
    select: { id: true },
  })
  if (activeContract) {
    throw new PostServiceError(
      409,
      'ACTIVE_CONTRACT_EXISTS',
      'Phòng đang có hợp đồng thuê hiệu lực, không thể tạo hoặc xuất bản tin cho thuê'
    )
  }

  return room
}

// Strict public-safe projection (never exposes author email/phone/CCCD/contracts)
const PUBLIC_POST_INCLUDE = {
  author: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      roles: true,
    },
  },
  photos: {
    orderBy: { sortOrder: 'asc' as const },
    select: { id: true, url: true, sortOrder: true },
  },
  room: {
    select: {
      id: true,
      roomNumber: true,
      status: true,
      isHidden: true,
      monthlyRent: true,
      area: true,
      capacity: true,
      house: {
        select: {
          id: true,
          ownerId: true,
          name: true,
          address: true,
          latitude: true,
          longitude: true,
          status: true,
        },
      },
    },
  },
}

type RawPostWithRelations = Prisma.PostGetPayload<{ include: typeof PUBLIC_POST_INCLUDE }>

export function computeBlurredCoords(postId: number, lat: number | null, lng: number | null, blur: boolean) {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { displayLat: null, displayLng: null, isLocationBlurred: false }
  }
  if (!blur) {
    return { displayLat: Number(lat.toFixed(6)), displayLng: Number(lng.toFixed(6)), isLocationBlurred: false }
  }
  // Deterministic ~180m blur offset so exact private coordinates are never leaked (US-106)
  const angle = ((postId * 2654435761) % 360) * (Math.PI / 180)
  const deltaLat = Math.cos(angle) * 0.0016
  const deltaLng = (Math.sin(angle) * 0.0016) / Math.max(0.2, Math.cos((lat * Math.PI) / 180))
  return {
    displayLat: Number((lat + deltaLat).toFixed(5)),
    displayLng: Number((lng + deltaLng).toFixed(5)),
    isLocationBlurred: true,
  }
}

function serializePost(
  post: RawPostWithRelations,
  viewerState?: {
    likedIds: Set<number>
    savedIds: Set<number>
    distanceMap?: Map<number, number>
    includePrivateContact?: boolean
    trustMap?: Map<number, CompactTrustSummary>
  }
) {
  const mergedAmenities = Array.isArray(post.amenities)
    ? (post.amenities as string[])
    : []
  const rawLat = post.latitude ?? post.room?.house.latitude ?? null
  const rawLng = post.longitude ?? post.room?.house.longitude ?? null
  const { displayLat, displayLng, isLocationBlurred } = computeBlurredCoords(
    post.id,
    rawLat,
    rawLng,
    post.blurLocation
  )
  const distMeters = viewerState?.distanceMap?.get(post.id)
  const distanceKm = distMeters !== undefined ? Number((distMeters / 1000).toFixed(1)) : null
  const detectedArea = detectHcmcAreaFromLocation(post.location || post.room?.house.address || '')

  return {
    id: post.id,
    authorId: post.authorId,
    roomId: post.roomId,
    type: post.type,
    isDemo: Boolean(post.isDemo),
    detectedArea: detectedArea?.name ?? null,
    detectedAreaCode: detectedArea?.code ?? null,
    title: post.title,
    content: post.content,
    price: post.price !== null ? Number(post.price) : null,
    depositAmount: post.depositAmount !== null ? Number(post.depositAmount) : null,
    minLeaseMonths: post.minLeaseMonths,
    noticeDays: post.noticeDays,
    area: post.area !== null ? Number(post.area) : null,
    location: post.location,
    displayLat,
    displayLng,
    isLocationBlurred,
    distanceKm,
    distanceLabel: distanceKm !== null ? `${distanceKm.toFixed(1)} km` : null,
    roomType: post.roomType,
    amenities: mergedAmenities,
    videoUrl: post.videoUrl ?? null,
    contactName: post.contactName ?? null,
    contactPhone: viewerState?.includePrivateContact ? (post.contactPhone ?? null) : null,
    shareScope: post.shareScope,
    rating: post.rating,
    status: post.status,
    moderationStatus: post.moderationStatus,
    needsUpdate: post.needsUpdate,
    needsUpdateReason: post.needsUpdateReason,
    referralCode: post.referralCode,
    likesCount: post.likesCount,
    savesCount: post.savesCount,
    commentsCount: post.commentsCount,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: {
      id: post.author.id,
      fullName: post.author.fullName,
      avatarUrl: post.author.avatarUrl,
      roles: post.author.roles.split(',').filter(Boolean),
    },
    photos: post.photos,
    room: post.room
      ? {
          id: post.room.id,
          roomNumber: post.room.roomNumber,
          status: post.room.status,
          monthlyRent: post.room.monthlyRent,
          area: post.room.area,
          capacity: post.room.capacity,
          houseId: post.room.house.id,
          houseName: post.room.house.name,
          houseAddress: post.room.house.address,
        }
      : null,
    isLiked: viewerState ? viewerState.likedIds.has(post.id) : false,
    isSaved: viewerState ? viewerState.savedIds.has(post.id) : false,
    statusConfirmedAt: post.statusConfirmedAt ?? null,
    statusConfirmedSource: post.statusConfirmedSource ?? null,
    trustSummary: viewerState?.trustMap?.get(post.id) ?? null,
  }
}

async function getViewerInteractions(postIds: number[], viewerId?: number) {
  const likedIds = new Set<number>()
  const savedIds = new Set<number>()
  if (!viewerId || postIds.length === 0) return { likedIds, savedIds }

  const [likes, saves] = await Promise.all([
    prisma.postLike.findMany({
      where: { userId: viewerId, postId: { in: postIds } },
      select: { postId: true },
    }),
    prisma.savedPost.findMany({
      where: { userId: viewerId, postId: { in: postIds } },
      select: { postId: true },
    }),
  ])

  for (const l of likes) likedIds.add(l.postId)
  for (const s of saves) savedIds.add(s.postId)
  return { likedIds, savedIds }
}

/**
 * US-081 (FOR_RENT), US-082 (ROOMMATE), US-083 (REVIEW):
 * Create a new post in DRAFT status with strict validation.
 */
export async function createPost(
  actor: PostActor,
  input: {
    type: string
    title: string
    content?: string
    price?: number | string | null
    depositAmount?: number | string | null
    minLeaseMonths?: number | string | null
    noticeDays?: number | string | null
    area?: number | string | null
    location?: string
    latitude?: number | string | null
    longitude?: number | string | null
    blurLocation?: boolean
    roomType?: string | null
    roomId?: number | string | null
    amenities?: string[]
    videoUrl?: string | null
    contactName?: string | null
    contactPhone?: string | null
    shareScope?: string | null
    rating?: number | string | null
    photos?: string[]
    roleContext?: string | null
    requirePhotos?: boolean
  }
) {
  const allRoles = normalizePostingRoles(actor.roles)
  const nonAdminRoles = allRoles.filter(
    (r): r is 'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER' => r !== 'ADMIN'
  )

  if (nonAdminRoles.length === 0) {
    throw new PostServiceError(
      403,
      'ADMIN_CANNOT_CREATE_POST',
      'Tài khoản Quản trị viên (ADMIN) chỉ thực hiện kiểm duyệt và quản trị hệ thống theo quy tắc nghiệp vụ, không trực tiếp tạo bài đăng.'
    )
  }

  let effectiveRoles = nonAdminRoles
  if (input.roleContext !== undefined && input.roleContext !== null && String(input.roleContext).trim() !== '') {
    const rawCtx = String(input.roleContext).trim().toUpperCase()
    const normCtx = rawCtx === 'CTV' ? 'COLLABORATOR' : rawCtx
    if (normCtx === 'ADMIN') {
      throw new PostServiceError(
        403,
        'ADMIN_CONTEXT_CANNOT_POST',
        'Bạn đang ở ngữ cảnh Quản trị viên (ADMIN). Vui lòng chuyển sang vai trò Chủ trọ, Cộng tác viên, Khách thuê hoặc Người tìm trọ để đăng tin.'
      )
    }
    if (!nonAdminRoles.includes(normCtx as 'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER')) {
      throw new PostServiceError(
        403,
        'ROLE_CONTEXT_FORBIDDEN',
        `Tài khoản của bạn không có quyền đăng tin dưới vai trò ${normCtx}`
      )
    }
    effectiveRoles = [normCtx as 'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER']
  }

  const type = String(input.type || '').trim().toUpperCase() as PostType
  if (!POST_TYPES.includes(type)) {
    throw new PostServiceError(400, 'INVALID_POST_TYPE', 'Loại bài đăng phải là FOR_RENT, ROOMMATE hoặc REVIEW')
  }

  const title = sanitizePlainText(String(input.title || ''))
  if (title.length < 5 || title.length > 150) {
    throw new PostServiceError(400, 'INVALID_TITLE', 'Tiêu đề bài đăng phải từ 5 đến 150 ký tự')
  }

  let content = sanitizePlainText(String(input.content || ''))
  let location = sanitizePlainText(String(input.location || ''))
  let price = parseOptionalPositiveDecimal(input.price, 'Giá thuê', 1_000_000_000)
  const depositAmount = parseOptionalPositiveDecimal(input.depositAmount, 'Tiền đặt cọc', 1_000_000_000)
  const minLeaseMonths = parseOptionalBoundedInt(input.minLeaseMonths, 'Thời hạn thuê tối thiểu (tháng)', 1, 120)
  const noticeDays = parseOptionalBoundedInt(input.noticeDays, 'Số ngày báo trước', 0, 365)
  let area = parseOptionalPositiveDecimal(input.area, 'Diện tích', 10_000, true)
  const latitude = parseOptionalCoordinate(input.latitude, 'Vĩ độ (latitude)', -90, 90)
  const longitude = parseOptionalCoordinate(input.longitude, 'Kinh độ (longitude)', -180, 180)
  const photos = validatePhotoUrls(input.photos)
  if (input.requirePhotos && photos.length === 0) {
    throw new PostServiceError(400, 'PHOTOS_REQUIRED', 'Vui lòng tải lên hoặc chọn ít nhất 1 hình ảnh thực tế của phòng')
  }
  const amenities = parseAmenities(input.amenities)
  const videoUrl = validateVideoUrl(input.videoUrl)
  const { contactName, contactPhone } = parseContactFields(input.contactName, input.contactPhone)
  const roomType = input.roomType ? sanitizePlainText(String(input.roomType)).slice(0, 50) : null
  const shareScope = input.shareScope ? sanitizePlainText(String(input.shareScope)).slice(0, 255) : null

  let linkedRoomId: number | null = null
  if (input.roomId !== undefined && input.roomId !== null && input.roomId !== '') {
    if (type !== 'FOR_RENT') {
      throw new PostServiceError(400, 'ROOM_LINK_ONLY_FOR_RENT', 'Chỉ bài FOR_RENT mới được liên kết trực tiếp với phòng')
    }
    const parsedRoomId = Number(input.roomId)
    if (!Number.isInteger(parsedRoomId) || parsedRoomId <= 0) {
      throw new PostServiceError(400, 'INVALID_ROOM_ID', 'Mã phòng không hợp lệ')
    }
    const room = await assertRoomEligibleForPost(parsedRoomId, actor, effectiveRoles)
    linkedRoomId = room.id
    if (price === null) price = new Prisma.Decimal(Number(room.monthlyRent).toFixed(2))
    if (area === null && room.area !== null) area = new Prisma.Decimal(Number(room.area).toFixed(2))
    if (!location) location = room.house.address
  }

  // Type-specific rules (BUSINESS_RULES Section 2 & 5)
  let rating: number | null = null
  let moderationStatus: ModerationStatus = 'APPROVED'

  if (type === 'FOR_RENT') {
    const canPostForRent = effectiveRoles.some((r) => r === 'LANDLORD' || r === 'COLLABORATOR')
    if (!canPostForRent) {
      throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Chủ trọ hoặc Cộng tác viên được cấp quyền mới được đăng bài cho thuê')
    }
    // Pure COLLABORATOR (without LANDLORD role) must link an authorized AVAILABLE room from an ACTIVE partnership
    if (!effectiveRoles.includes('LANDLORD') && !linkedRoomId) {
      throw new PostServiceError(
        403,
        'CTV_ROOM_REQUIRED',
        'Cộng tác viên chỉ được đăng tin Cho thuê từ nguồn phòng trống đã được Chủ trọ cấp quyền hợp tác'
      )
    }
    if (price === null || price.lte(0)) {
      throw new PostServiceError(400, 'PRICE_REQUIRED', 'Bài FOR_RENT bắt buộc có giá thuê lớn hơn 0')
    }
    if (!location) {
      throw new PostServiceError(400, 'LOCATION_REQUIRED', 'Bài FOR_RENT bắt buộc có vị trí/địa chỉ')
    }
    if (!content) {
      content = title
    }
  } else if (type === 'ROOMMATE') {
    if (!location) {
      throw new PostServiceError(400, 'LOCATION_REQUIRED', 'Bài tìm người ở ghép bắt buộc có khu vực/vị trí')
    }
    if (!content || content.length < 10) {
      throw new PostServiceError(400, 'DESCRIPTION_REQUIRED', 'Bài ROOMMATE cần mô tả tối thiểu 10 ký tự')
    }
    if (!shareScope || shareScope.length < 3) {
      throw new PostServiceError(400, 'SHARE_SCOPE_REQUIRED', 'Bài ROOMMATE bắt buộc ghi rõ phạm vi chia sẻ phòng/chi phí')
    }
  } else if (type === 'REVIEW') {
    if (!location) {
      throw new PostServiceError(400, 'LOCATION_REQUIRED', 'Bài REVIEW bắt buộc có vị trí/khu vực phòng trọ')
    }
    if (!content || content.length < 20) {
      throw new PostServiceError(400, 'REVIEW_CONTENT_TOO_SHORT', 'Bài REVIEW cần nội dung đánh giá tối thiểu 20 ký tự')
    }
    const parsedRating = Number(input.rating)
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      throw new PostServiceError(400, 'INVALID_RATING', 'Bài REVIEW bắt buộc có điểm đánh giá từ 1 đến 5 sao')
    }
    rating = parsedRating
    // US-083 AC: REVIEW posts require moderation before public visibility
    moderationStatus = 'PENDING_REVIEW'
  }

  // Anti-duplicate guard against double-clicking or concurrent identical submissions
  const dedupeKey = `${actor.id}:${type}:${title.toLowerCase()}:${location.toLowerCase()}`
  if (inFlightCreateKeys.has(dedupeKey)) {
    throw new PostServiceError(
      409,
      'DUPLICATE_POST_SUBMISSION',
      'Yêu cầu đăng tin đang được xử lý, vui lòng không bấm lặp lại'
    )
  }

  inFlightCreateKeys.add(dedupeKey)
  try {
    const recentDup = await prisma.post.findFirst({
      where: {
        authorId: actor.id,
        type,
        title,
        location,
        createdAt: { gte: new Date(Date.now() - 30_000) },
      },
      select: { id: true },
    })
    if (recentDup) {
      throw new PostServiceError(
        409,
        'DUPLICATE_POST_SUBMISSION',
        'Tin đăng cùng tiêu đề và địa chỉ vừa được tạo. Hệ thống đã chặn tạo tin trùng lặp.'
      )
    }

    const initialConfirmSource = linkedRoomId
      ? effectiveRoles.includes('LANDLORD')
        ? 'LANDLORD_CONFIRMATION'
        : 'COLLABORATOR_CONFIRMATION'
      : 'AUTHOR_SELF_DECLARED'
    const nowConfirm = new Date()

    const created = await prisma.post.create({
      data: {
        authorId: actor.id,
        roomId: linkedRoomId,
        type,
        title,
        content,
        price,
        depositAmount,
        minLeaseMonths,
        noticeDays,
        area,
        location,
        latitude,
        longitude,
        blurLocation: input.blurLocation !== undefined ? Boolean(input.blurLocation) : true,
        roomType,
        amenities: amenities && amenities.length > 0 ? amenities : Prisma.JsonNull,
        videoUrl,
        contactName,
        contactPhone,
        shareScope,
        rating,
        status: 'DRAFT', // US-081 AC: starts in DRAFT
        moderationStatus,
        statusConfirmedAt: nowConfirm,
        statusConfirmedSource: initialConfirmSource,
        statusConfirmations: {
          create: [
            {
              confirmedBy: actor.id,
              source: initialConfirmSource,
              roomStatusSnapshot: linkedRoomId ? 'AVAILABLE' : 'STANDALONE',
              note: 'Khởi tạo bài đăng và xác nhận thông tin phòng ban đầu.',
              confirmedAt: nowConfirm,
            },
          ],
        },
        roomLinks: linkedRoomId
          ? {
              create: [{ roomId: linkedRoomId, isPrimary: true }],
            }
          : undefined,
        photos: photos.length > 0
          ? {
              create: photos.map((url, idx) => ({ url, sortOrder: idx })),
            }
          : undefined,
      },
      include: PUBLIC_POST_INCLUDE,
    })

    return serializePost(created, {
      likedIds: new Set(),
      savedIds: new Set(),
      includePrivateContact: true,
    })
  } finally {
    inFlightCreateKeys.delete(dedupeKey)
  }
}

/**
 * US-084: Only the author can edit DRAFT or PUBLISHED posts.
 * Updates updatedAt automatically and NEVER resets moderationStatus.
 */
export async function updatePost(
  actor: PostActor,
  postId: number,
  input: {
    title?: string
    content?: string
    price?: number | string | null
    depositAmount?: number | string | null
    minLeaseMonths?: number | string | null
    noticeDays?: number | string | null
    area?: number | string | null
    location?: string
    latitude?: number | string | null
    longitude?: number | string | null
    blurLocation?: boolean
    roomType?: string | null
    amenities?: string[]
    videoUrl?: string | null
    contactName?: string | null
    contactPhone?: string | null
    shareScope?: string | null
    rating?: number | string | null
    photos?: string[]
  }
) {
  const existing = await prisma.post.findUnique({
    where: { id: postId },
    include: { photos: { orderBy: { sortOrder: 'asc' }, select: { url: true } } },
  })
  if (!existing) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  if (existing.authorId !== actor.id) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả mới có quyền chỉnh sửa bài đăng này')
  }

  const updateData: Prisma.PostUpdateInput = {}
  const typesToRevoke = new Set<VerificationType>()

  if (input.title !== undefined) {
    const title = sanitizePlainText(String(input.title))
    if (title.length < 5 || title.length > 150) {
      throw new PostServiceError(400, 'INVALID_TITLE', 'Tiêu đề bài đăng phải từ 5 đến 150 ký tự')
    }
    updateData.title = title
  }

  if (input.content !== undefined) {
    const content = sanitizePlainText(String(input.content))
    if (existing.type === 'REVIEW' && content.length < 20) {
      throw new PostServiceError(400, 'REVIEW_CONTENT_TOO_SHORT', 'Bài REVIEW cần nội dung đánh giá tối thiểu 20 ký tự')
    }
    if (existing.type === 'ROOMMATE' && content.length < 10) {
      throw new PostServiceError(400, 'DESCRIPTION_REQUIRED', 'Bài ROOMMATE cần mô tả tối thiểu 10 ký tự')
    }
    updateData.content = content
  }

  if (input.location !== undefined) {
    const location = sanitizePlainText(String(input.location))
    if (!location) {
      throw new PostServiceError(400, 'LOCATION_REQUIRED', 'Vị trí không được để trống')
    }
    if (location !== existing.location) {
      typesToRevoke.add('PROPERTY_ADDRESS')
    }
    updateData.location = location
  }

  if (input.price !== undefined) {
    const price = parseOptionalPositiveDecimal(input.price, 'Giá thuê', 1_000_000_000)
    if (existing.type === 'FOR_RENT' && (price === null || price.lte(0))) {
      throw new PostServiceError(400, 'PRICE_REQUIRED', 'Bài FOR_RENT bắt buộc có giá thuê lớn hơn 0')
    }
    const prevPrice = existing.price !== null ? Number(existing.price) : null
    const nextPrice = price !== null ? Number(price) : null
    if (prevPrice !== nextPrice) {
      typesToRevoke.add('PRICE_TRANSPARENCY')
    }
    updateData.price = price
  }

  if (input.area !== undefined) {
    updateData.area = parseOptionalPositiveDecimal(input.area, 'Diện tích', 10_000, true)
  }

  if (input.depositAmount !== undefined) {
    const dep = parseOptionalPositiveDecimal(input.depositAmount, 'Tiền đặt cọc', 1_000_000_000)
    const prevDep = existing.depositAmount !== null ? Number(existing.depositAmount) : null
    const nextDep = dep !== null ? Number(dep) : null
    if (prevDep !== nextDep) {
      typesToRevoke.add('PRICE_TRANSPARENCY')
    }
    updateData.depositAmount = dep
  }

  if (input.minLeaseMonths !== undefined) {
    const ml = parseOptionalBoundedInt(input.minLeaseMonths, 'Thời hạn thuê tối thiểu (tháng)', 1, 120)
    if (ml !== existing.minLeaseMonths) typesToRevoke.add('PRICE_TRANSPARENCY')
    updateData.minLeaseMonths = ml
  }

  if (input.noticeDays !== undefined) {
    const nd = parseOptionalBoundedInt(input.noticeDays, 'Số ngày báo trước', 0, 365)
    if (nd !== existing.noticeDays) typesToRevoke.add('PRICE_TRANSPARENCY')
    updateData.noticeDays = nd
  }

  if (input.latitude !== undefined) {
    const lat = parseOptionalCoordinate(input.latitude, 'Vĩ độ (latitude)', -90, 90)
    if (lat !== existing.latitude) typesToRevoke.add('PROPERTY_ADDRESS')
    updateData.latitude = lat
  }
  if (input.longitude !== undefined) {
    const lng = parseOptionalCoordinate(input.longitude, 'Kinh độ (longitude)', -180, 180)
    if (lng !== existing.longitude) typesToRevoke.add('PROPERTY_ADDRESS')
    updateData.longitude = lng
  }
  if (input.blurLocation !== undefined) {
    updateData.blurLocation = Boolean(input.blurLocation)
  }

  if (input.roomType !== undefined) {
    updateData.roomType = input.roomType ? sanitizePlainText(String(input.roomType)).slice(0, 50) : null
  }

  if (input.shareScope !== undefined) {
    const shareScope = input.shareScope ? sanitizePlainText(String(input.shareScope)).slice(0, 255) : null
    if (existing.type === 'ROOMMATE' && (!shareScope || shareScope.length < 3)) {
      throw new PostServiceError(400, 'SHARE_SCOPE_REQUIRED', 'Bài ROOMMATE bắt buộc ghi rõ phạm vi chia sẻ')
    }
    updateData.shareScope = shareScope
  }

  if (input.rating !== undefined) {
    if (existing.type === 'REVIEW') {
      const parsedRating = Number(input.rating)
      if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        throw new PostServiceError(400, 'INVALID_RATING', 'Điểm đánh giá phải từ 1 đến 5 sao')
      }
      updateData.rating = parsedRating
    }
  }

  if (input.amenities !== undefined) {
    const amenities = parseAmenities(input.amenities)
    updateData.amenities = amenities && amenities.length > 0 ? amenities : Prisma.JsonNull
  }

  if (input.videoUrl !== undefined) {
    updateData.videoUrl = validateVideoUrl(input.videoUrl)
  }

  if (input.contactName !== undefined || input.contactPhone !== undefined) {
    const parsedContact = parseContactFields(
      input.contactName !== undefined ? input.contactName : existing.contactName,
      input.contactPhone !== undefined ? input.contactPhone : existing.contactPhone
    )
    if (input.contactName !== undefined) updateData.contactName = parsedContact.contactName
    if (input.contactPhone !== undefined) updateData.contactPhone = parsedContact.contactPhone
  }

  const validatedPhotos = input.photos !== undefined ? validatePhotoUrls(input.photos) : null
  if (validatedPhotos !== null) {
    const oldUrls = existing.photos.map((p) => p.url)
    const samePhotos =
      oldUrls.length === validatedPhotos.length && oldUrls.every((u, i) => u === validatedPhotos[i])
    if (!samePhotos) {
      typesToRevoke.add('PHOTO_AUTHENTICITY')
    }
  }

  // Note: moderationStatus is intentionally untouched (US-084 AC: không tự mất trạng thái kiểm duyệt)
  const updated = await prisma.$transaction(async (tx) => {
    if (validatedPhotos !== null) {
      await tx.postPhoto.deleteMany({ where: { postId } })
      if (validatedPhotos.length > 0) {
        await tx.postPhoto.createMany({
          data: validatedPhotos.map((url, idx) => ({ postId, url, sortOrder: idx })),
        })
      }
    }
    return tx.post.update({
      where: { id: postId },
      data: updateData,
      include: PUBLIC_POST_INCLUDE,
    })
  })

  if (typesToRevoke.size > 0) {
    await autoRevokePostVerifications({
      postId,
      types: Array.from(typesToRevoke),
      reason:
        'Người đăng đã chỉnh sửa thông tin thuộc hạng mục đã xác minh (giá/địa chỉ/hình ảnh) — cần kiểm tra lại bằng chứng.',
      actorId: actor.id,
    })
  }

  const trustMap = await buildBatchTrustSummaries([updated])
  return serializePost(updated, {
    likedIds: new Set(),
    savedIds: new Set(),
    includePrivateContact: true,
    trustMap,
  })
}

/**
 * Publish a DRAFT/HIDDEN post (re-validating linked room eligibility).
 */
export async function publishPost(actor: PostActor, postId: number) {
  const existing = await prisma.post.findUnique({
    where: { id: postId },
    include: PUBLIC_POST_INCLUDE,
  })
  if (!existing) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  // BUSINESS_RULES Section 2: Only the author publishes their own post (ADMIN moderates via /moderate, never bypasses author ownership)
  if (existing.authorId !== actor.id) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả mới có quyền xuất bản bài đăng này')
  }
  if (existing.status === 'CLOSED') {
    throw new PostServiceError(400, 'POST_CLOSED', 'Bài đăng đã đóng không thể xuất bản lại')
  }
  if (existing.roomId) {
    await assertRoomEligibleForPost(existing.roomId, actor)
  }
  // Idempotent publish when user clicks Publish twice
  if (existing.status === 'PUBLISHED') {
    return serializePost(existing, {
      likedIds: new Set(),
      savedIds: new Set(),
      includePrivateContact: true,
    })
  }

  const publishSource = existing.room
    ? existing.room.house.ownerId === actor.id
      ? 'LANDLORD_CONFIRMATION'
      : 'COLLABORATOR_CONFIRMATION'
    : 'AUTHOR_SELF_DECLARED'
  const nowPublish = new Date()

  const updated = await prisma.post.update({
    where: { id: postId },
    data: {
      status: 'PUBLISHED',
      statusConfirmedAt: nowPublish,
      statusConfirmedSource: publishSource,
      statusConfirmations: {
        create: [
          {
            confirmedBy: actor.id,
            source: publishSource,
            roomStatusSnapshot: existing.room?.status ?? 'STANDALONE',
            note: 'Xuất bản bài đăng công khai lên Marketplace.',
            confirmedAt: nowPublish,
          },
        ],
      },
    },
    include: PUBLIC_POST_INCLUDE,
  })
  const trustMap = await buildBatchTrustSummaries([updated])
  return serializePost(updated, {
    likedIds: new Set(),
    savedIds: new Set(),
    includePrivateContact: true,
    trustMap,
  })
}

/**
 * US-085: Hide or Close a post (removes from public feed, preserves history for author).
 */
export async function updatePostStatus(actor: PostActor, postId: number, status: 'HIDDEN' | 'CLOSED') {
  const existing = await prisma.post.findUnique({ where: { id: postId } })
  if (!existing) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  const isAdmin = actor.roles.includes('ADMIN')
  if (existing.authorId !== actor.id && !isAdmin) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả mới có quyền ẩn hoặc đóng bài đăng này')
  }

  const updated = await prisma.post.update({
    where: { id: postId },
    data: { status },
    include: PUBLIC_POST_INCLUDE,
  })
  return serializePost(updated)
}

/**
 * US-083: Admin moderation for REVIEW (or any) posts.
 */
export async function moderatePost(
  actor: PostActor,
  postId: number,
  moderationStatus: 'APPROVED' | 'REJECTED'
) {
  if (!actor.roles.includes('ADMIN')) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Quản trị viên mới có quyền kiểm duyệt bài đăng')
  }
  const existing = await prisma.post.findUnique({ where: { id: postId } })
  if (!existing) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }

  const updated = await prisma.post.update({
    where: { id: postId },
    data: {
      moderationStatus,
      moderatedBy: actor.id,
      moderatedAt: new Date(),
    },
    include: PUBLIC_POST_INCLUDE,
  })
  if (moderationStatus === 'REJECTED') {
    await autoRevokePostVerifications({
      postId,
      reason: 'Bài đăng bị từ chối kiểm duyệt bởi Quản trị viên.',
      actorId: actor.id,
    })
  }
  return serializePost(updated)
}

/**
 * US-086 & US-087: Public paginated & filterable feed.
 * Guarantees:
 * - Only PUBLISHED & APPROVED posts
 * - Linked room MUST NOT be hidden, MUST be AVAILABLE, and house MUST be ACTIVE
 * - Cursor pagination never repeats items
 * - Validates minPrice <= maxPrice and minArea <= maxArea
 */
export async function listPublicPosts(
  query: {
    q?: string
    location?: string
    region?: string
    type?: string
    roomType?: string
    roomStatus?: string
    minPrice?: string | number
    maxPrice?: string | number
    minArea?: string | number
    maxArea?: string | number
    amenities?: string
    lat?: string | number
    lng?: string | number
    radiusKm?: string | number
    sort?: string
    verifiedOnly?: string | boolean
    cursor?: string | number
    page?: string | number
    limit?: string | number
  },
  viewerId?: number
) {
  const demoEnabled = isDemoModeEnabled()
  const limitRaw = query.limit !== undefined ? Number(query.limit) : 12
  if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 50) {
    throw new PostServiceError(400, 'INVALID_LIMIT', 'limit phải là số nguyên từ 1 đến 50')
  }
  const limit = limitRaw

  const minPrice = parseOptionalPositiveDecimal(query.minPrice, 'Giá tối thiểu')
  const maxPrice = parseOptionalPositiveDecimal(query.maxPrice, 'Giá tối đa')
  if (minPrice !== null && maxPrice !== null && minPrice.gt(maxPrice)) {
    throw new PostServiceError(400, 'INVALID_PRICE_RANGE', 'Giá tối thiểu không được lớn hơn giá tối đa')
  }

  const minArea = parseOptionalPositiveDecimal(query.minArea, 'Diện tích tối thiểu')
  const maxArea = parseOptionalPositiveDecimal(query.maxArea, 'Diện tích tối đa')
  if (minArea !== null && maxArea !== null && minArea.gt(maxArea)) {
    throw new PostServiceError(400, 'INVALID_AREA_RANGE', 'Diện tích tối thiểu không được lớn hơn diện tích tối đa')
  }

  const andConditions: Prisma.PostWhereInput[] = [
    { status: 'PUBLISHED' },
    { moderationStatus: 'APPROVED' },
    {
      OR: [
        { roomId: null },
        {
          room: {
            isHidden: false,
            status: 'AVAILABLE',
            house: { status: 'ACTIVE' },
            contracts: { none: { status: 'ACTIVE' } },
          },
        },
      ],
    },
  ]

  if (!demoEnabled) {
    andConditions.push({ isDemo: false })
  }

  if (query.verifiedOnly === 'true' || query.verifiedOnly === true) {
    andConditions.push({
      isDemo: false,
      verifications: {
        some: {
          status: 'ACTIVE',
          expiresAt: { gt: new Date() },
        },
      },
    })
  }

  if (query.roomStatus && query.roomStatus.trim().toUpperCase() === 'AVAILABLE') {
    andConditions.push({
      room: {
        isHidden: false,
        status: 'AVAILABLE',
        house: { status: 'ACTIVE' },
        contracts: { none: { status: 'ACTIVE' } },
      },
    })
  }

  if (query.type && POST_TYPES.includes(query.type.toUpperCase() as PostType)) {
    andConditions.push({ type: query.type.toUpperCase() })
  }

  if (query.roomType && query.roomType.trim()) {
    andConditions.push({ roomType: query.roomType.trim() })
  }

  const loc = (query.location || query.region || '').trim()
  if (loc) {
    const tokens = resolveHcmcRegionTokens(loc)
    andConditions.push({
      OR: tokens.flatMap((tok) => [
        { location: { contains: tok } },
        { room: { house: { address: { contains: tok } } } },
      ]),
    })
  }

  if (query.q && query.q.trim()) {
    const keyword = query.q.trim()
    andConditions.push({
      OR: [
        { title: { contains: keyword } },
        { content: { contains: keyword } },
        { location: { contains: keyword } },
      ],
    })
  }

  if (minPrice !== null || maxPrice !== null) {
    const priceFilter: Prisma.DecimalNullableFilter = {}
    if (minPrice !== null) priceFilter.gte = minPrice
    if (maxPrice !== null) priceFilter.lte = maxPrice
    andConditions.push({ price: priceFilter })
  }

  if (minArea !== null || maxArea !== null) {
    const areaFilter: Prisma.DecimalNullableFilter = {}
    if (minArea !== null) areaFilter.gte = minArea
    if (maxArea !== null) areaFilter.lte = maxArea
    andConditions.push({ area: areaFilter })
  }

  // US-103 & US-105: Spatial radius filter via MySQL ST_Distance_Sphere(POINT(lng, lat), POINT(centerLng, centerLat))
  const distanceMap = new Map<number, number>()
  const hasCenter =
    query.lat !== undefined && query.lat !== '' && query.lng !== undefined && query.lng !== ''
  if (hasCenter) {
    const centerLat = Number(query.lat)
    const centerLng = Number(query.lng)
    if (
      !Number.isFinite(centerLat) ||
      !Number.isFinite(centerLng) ||
      centerLat < -90 ||
      centerLat > 90 ||
      centerLng < -180 ||
      centerLng > 180
    ) {
      throw new PostServiceError(400, 'INVALID_COORDINATES', 'Tọa độ tìm kiếm (lat/lng) không hợp lệ')
    }
    const radiusKm =
      query.radiusKm !== undefined && query.radiusKm !== '' ? Number(query.radiusKm) : 10
    if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 100) {
      throw new PostServiceError(400, 'INVALID_RADIUS', 'Bán kính tìm kiếm phải lớn hơn 0 và tối đa 100 km')
    }
    const maxMeters = radiusKm * 1000
    // Conservative bounding box (1% margin over the sphere used by MySQL) so ST_Distance_Sphere is only evaluated
    // for candidates near the centre. It can only drop rows that are certainly outside the radius, so the exact
    // distance filter below still decides the result. Skipped near the poles / antimeridian.
    const box = spatialBoundingBox(centerLat, centerLng, radiusKm)
    const spatialRows = await prisma.$queryRaw<Array<{ id: number; dist_m: number }>>`
      SELECT p.id,
        ST_Distance_Sphere(
          POINT(COALESCE(p.longitude, h.longitude), COALESCE(p.latitude, h.latitude)),
          POINT(${centerLng}, ${centerLat})
        ) AS dist_m
      FROM post p
      LEFT JOIN room r ON p.room_id = r.id
      LEFT JOIN house h ON r.house_id = h.id
      WHERE p.status = 'PUBLISHED'
        AND p.moderation_status = 'APPROVED'
        AND (${demoEnabled ? 1 : 0} = 1 OR p.is_demo = 0)
        AND COALESCE(p.latitude, h.latitude) IS NOT NULL
        AND COALESCE(p.longitude, h.longitude) IS NOT NULL
        AND COALESCE(p.latitude, h.latitude) BETWEEN ${box.minLat} AND ${box.maxLat}
        AND (${box.useLng ? 1 : 0} = 0 OR COALESCE(p.longitude, h.longitude) BETWEEN ${box.minLng} AND ${box.maxLng})
      HAVING dist_m <= ${maxMeters}
      ORDER BY dist_m ASC
    `
    const matchedIds: number[] = []
    for (const row of spatialRows) {
      const idNum = Number(row.id)
      matchedIds.push(idNum)
      distanceMap.set(idNum, Number(row.dist_m))
    }
    andConditions.push({ id: { in: matchedIds.length > 0 ? matchedIds : [-1] } })
  }

  // US-105: Combined amenities filter (every requested amenity must be present)
  const requestedAmenities = (query.amenities || '')
    .split(',')
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)

  const sort = query.sort || 'newest'
  let orderBy: Prisma.PostOrderByWithRelationInput[] = [{ id: 'desc' }]
  if (sort === 'price_asc') orderBy = [{ price: 'asc' }, { id: 'desc' }]
  else if (sort === 'price_desc') orderBy = [{ price: 'desc' }, { id: 'desc' }]
  else if (sort === 'area_desc') orderBy = [{ area: 'desc' }, { id: 'desc' }]

  const baseWhere: Prisma.PostWhereInput = { AND: andConditions }

  let cursorId: number | null = null
  let page = 1
  if (query.cursor !== undefined && query.cursor !== '') {
    cursorId = Number(query.cursor)
    if (!Number.isInteger(cursorId) || cursorId <= 0) {
      throw new PostServiceError(400, 'INVALID_CURSOR', 'Cursor phân trang không hợp lệ')
    }
  } else if (query.page !== undefined && query.page !== '') {
    page = Number(query.page)
    if (!Number.isInteger(page) || page < 1) {
      throw new PostServiceError(400, 'INVALID_PAGE', 'Số trang không hợp lệ')
    }
  }

  let sliced: RawPostWithRelations[]
  let total: number
  let hasMore: boolean

  if (requestedAmenities.length > 0) {
    // Amenities live in a JSON column, so they are matched in memory — but only on the light {id, amenities}
    // projection; the heavy relations (photos, author, room…) are loaded for the requested page only.
    const candidates = await prisma.post.findMany({
      where: baseWhere,
      orderBy,
      select: { id: true, amenities: true },
    })
    const filtered = candidates.filter((p) => {
      const postAms = Array.isArray(p.amenities)
        ? (p.amenities as string[]).map((a) => String(a).toLowerCase())
        : []
      return requestedAmenities.every((reqAm) => postAms.some((pa) => pa.includes(reqAm)))
    })
    total = filtered.length
    const startIdx = cursorId !== null ? Math.max(0, filtered.findIndex((p) => p.id < cursorId)) : (page - 1) * limit
    const windowIds = filtered.slice(startIdx, startIdx + limit + 1).map((p) => p.id)
    hasMore = windowIds.length > limit
    const pageIds = hasMore ? windowIds.slice(0, limit) : windowIds
    const pageRows = pageIds.length > 0
      ? await prisma.post.findMany({ where: { id: { in: pageIds } }, include: PUBLIC_POST_INCLUDE })
      : []
    const byId = new Map(pageRows.map((p) => [p.id, p]))
    sliced = pageIds.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p))
  } else {
    total = await prisma.post.count({ where: baseWhere })
    const findWhere: Prisma.PostWhereInput =
      cursorId !== null && sort === 'newest'
        ? { AND: [...andConditions, { id: { lt: cursorId } }] }
        : baseWhere

    const rows = await prisma.post.findMany({
      where: findWhere,
      orderBy,
      skip: cursorId !== null ? 0 : (page - 1) * limit,
      take: limit + 1,
      include: PUBLIC_POST_INCLUDE,
    })
    hasMore = rows.length > limit
    sliced = hasMore ? rows.slice(0, limit) : rows
  }

  if (hasCenter && sort === 'distance_asc') {
    sliced.sort((a, b) => (distanceMap.get(a.id) ?? 1e12) - (distanceMap.get(b.id) ?? 1e12))
  }

  const nextCursor = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null

  const [interactions, trustMap] = await Promise.all([
    getViewerInteractions(
      sliced.map((p) => p.id),
      viewerId
    ),
    buildBatchTrustSummaries(sliced),
  ])

  return {
    items: sliced.map((p) => serializePost(p, { ...interactions, distanceMap, trustMap })),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    hasMore,
    nextCursor,
    demoMode: demoEnabled,
  }
}

// US-104: Address autocomplete with TTL cache & Vietnam fallback
const GEOCODE_CACHE = new Map<string, { expiresAt: number; items: Array<{ label: string; lat: number; lng: number }> }>()
const FALLBACK_PLACES = [
  ...HCMC_AREAS.map((a) => ({
    label: `${a.name}, TP. Hồ Chí Minh (${a.wards2025.slice(0, 2).join(' · ')})`,
    lat: a.centerLat,
    lng: a.centerLng,
  })),
  { label: 'Quận Cầu Giấy, Hà Nội', lat: 21.0362, lng: 105.7906 },
  { label: 'Quận Hải Châu, Đà Nẵng', lat: 16.0678, lng: 108.2208 },
]

export async function geocodeSearch(queryText: string) {
  const q = sanitizePlainText(queryText).trim()
  if (q.length < 2) return { items: [], source: 'cache' as const }

  const cacheKey = q.toLowerCase()
  const cached = GEOCODE_CACHE.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return { items: cached.items, source: 'cache' as const }
  }

  const localMatches = FALLBACK_PLACES.filter((p) => p.label.toLowerCase().includes(cacheKey))

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=vn&q=${encodeURIComponent(q)}`
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TroMate-PropTech/1.0 (student-project)' },
    })
    clearTimeout(timer)
    if (resp.ok) {
      const data = (await resp.json()) as Array<{ display_name: string; lat: string; lon: string }>
      const items = data.map((d) => ({
        label: d.display_name,
        lat: Number(d.lat),
        lng: Number(d.lon),
      }))
      const merged = items.length > 0 ? items : localMatches
      if (GEOCODE_CACHE.size > 200) GEOCODE_CACHE.clear()
      GEOCODE_CACHE.set(cacheKey, { expiresAt: Date.now() + 10 * 60 * 1000, items: merged })
      return { items: merged, source: items.length > 0 ? ('nominatim' as const) : ('fallback' as const) }
    }
  } catch {
    // Graceful fallback when offline or rate-limited (US-104 AC)
  }

  return {
    items: localMatches,
    source: 'fallback' as const,
    fallbackNotice: 'Dịch vụ gợi ý địa chỉ đang bận — bạn có thể chọn gợi ý nhanh hoặc nhập tọa độ thủ công.',
  }
}

/**
 * List posts authored by the authenticated user (includes DRAFT, PUBLISHED, HIDDEN, CLOSED & history).
 */
export async function listMyPosts(actor: PostActor, statusFilter?: string) {
  const where: Prisma.PostWhereInput = { authorId: actor.id }
  if (statusFilter && POST_STATUSES.includes(statusFilter.toUpperCase() as PostStatus)) {
    where.status = statusFilter.toUpperCase()
  }

  const rows = await prisma.post.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    include: PUBLIC_POST_INCLUDE,
  })

  const [interactions, trustMap] = await Promise.all([
    getViewerInteractions(
      rows.map((p) => p.id),
      actor.id
    ),
    buildBatchTrustSummaries(rows),
  ])
  return rows.map((p) => serializePost(p, { ...interactions, includePrivateContact: true, trustMap }))
}

/**
 * Get a single post detail.
 * Public posts are visible to anyone; DRAFT/HIDDEN/CLOSED/PENDING_REVIEW only to author or ADMIN.
 */
export async function getPostDetail(postId: number, viewer?: PostActor) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: PUBLIC_POST_INCLUDE,
  })

  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }

  const isAuthorOrAdmin =
    Boolean(viewer) && (post.authorId === viewer!.id || viewer!.roles.includes('ADMIN'))

  const linkedRoomUnavailable =
    post.room !== null &&
    (post.room.isHidden || post.room.status !== 'AVAILABLE' || post.room.house.status !== 'ACTIVE')

  const isPubliclyVisible =
    post.status === 'PUBLISHED' &&
    post.moderationStatus === 'APPROVED' &&
    !linkedRoomUnavailable &&
    (!post.isDemo || isDemoModeEnabled())

  if (!isPubliclyVisible && !isAuthorOrAdmin) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Bài đăng không tồn tại hoặc đã bị ẩn')
  }

  const [interactions, trustMap] = await Promise.all([
    getViewerInteractions([post.id], viewer?.id),
    buildBatchTrustSummaries([post]),
  ])
  return serializePost(post, { ...interactions, includePrivateContact: isAuthorOrAdmin, trustMap })
}

/**
 * Live HCMC District & Ward Discovery summary (zero fabricated statistics).
 * Aggregates actual public FOR_RENT listings across all 22 HCMC areas + TP Thủ Đức.
 */
export async function getHcmcDistrictDiscovery() {
  const demoEnabled = isDemoModeEnabled()
  const rows = await prisma.post.findMany({
    where: {
      type: 'FOR_RENT',
      status: 'PUBLISHED',
      moderationStatus: 'APPROVED',
      ...(demoEnabled ? {} : { isDemo: false }),
      OR: [
        { roomId: null },
        {
          room: {
            isHidden: false,
            status: 'AVAILABLE',
            house: { status: 'ACTIVE' },
            contracts: { none: { status: 'ACTIVE' } },
          },
        },
      ],
    },
    select: {
      id: true,
      location: true,
      price: true,
      isDemo: true,
      room: { select: { house: { select: { address: true } } } },
    },
  })

  const statsMap = new Map<
    string,
    { count: number; demoCount: number; realCount: number; minPrice: number | null; maxPrice: number | null }
  >()
  for (const area of HCMC_AREAS) {
    statsMap.set(area.code, { count: 0, demoCount: 0, realCount: 0, minPrice: null, maxPrice: null })
  }

  let totalDemoListings = 0
  let totalRealListings = 0

  for (const row of rows) {
    if (row.isDemo) totalDemoListings += 1
    else totalRealListings += 1

    const combined = `${row.location || ''} ${row.room?.house.address || ''}`
    const detected = detectHcmcAreaFromLocation(combined)
    if (!detected) continue

    const entry = statsMap.get(detected.code)!
    entry.count += 1
    if (row.isDemo) entry.demoCount += 1
    else entry.realCount += 1

    if (row.price !== null) {
      const p = Number(row.price)
      if (Number.isFinite(p) && p > 0) {
        entry.minPrice = entry.minPrice === null ? p : Math.min(entry.minPrice, p)
        entry.maxPrice = entry.maxPrice === null ? p : Math.max(entry.maxPrice, p)
      }
    }
  }

  const areas = HCMC_AREAS.map((area) => {
    const s = statsMap.get(area.code)!
    return {
      code: area.code,
      name: area.name,
      shortLabel: area.shortLabel,
      zone: area.zone,
      zoneLabel: area.zoneLabel,
      legacyNote: area.legacyNote,
      wards2025: area.wards2025,
      highlights: area.highlights,
      centerLat: area.centerLat,
      centerLng: area.centerLng,
      count: s.count,
      demoCount: s.demoCount,
      realCount: s.realCount,
      minPrice: s.minPrice,
      maxPrice: s.maxPrice,
    }
  })

  return {
    demoMode: demoEnabled,
    totalListings: rows.length,
    totalDemoListings,
    totalRealListings,
    areas,
  }
}

/**
 * Related listings in the same HCMC area + Similar listings by monthly rent (±25%).
 * Strictly respects public visibility, active AVAILABLE room rules, and Demo Mode gating.
 */
export async function getRelatedPosts(postId: number, viewerId?: number) {
  const demoEnabled = isDemoModeEnabled()
  const target = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      location: true,
      price: true,
      isDemo: true,
      status: true,
      moderationStatus: true,
      room: { select: { house: { select: { address: true } } } },
    },
  })

  if (!target || (target.isDemo && !demoEnabled)) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }

  const publicVisibilityAnd: Prisma.PostWhereInput[] = [
    { id: { not: postId } },
    { type: 'FOR_RENT' },
    { status: 'PUBLISHED' },
    { moderationStatus: 'APPROVED' },
    ...(demoEnabled ? [] : [{ isDemo: false }]),
    {
      OR: [
        { roomId: null },
        {
          room: {
            isHidden: false,
            status: 'AVAILABLE',
            house: { status: 'ACTIVE' },
            contracts: { none: { status: 'ACTIVE' } },
          },
        },
      ],
    },
  ]

  const detectedArea = detectHcmcAreaFromLocation(
    `${target.location || ''} ${target.room?.house.address || ''}`
  )
  const areaTokens = detectedArea
    ? resolveHcmcRegionTokens(detectedArea.name)
    : target.location
      ? [target.location.split(',')[0].trim()].filter(Boolean)
      : []

  const sameAreaRows =
    areaTokens.length > 0
      ? await prisma.post.findMany({
          where: {
            AND: [
              ...publicVisibilityAnd,
              {
                OR: areaTokens.flatMap((tok) => [
                  { location: { contains: tok } },
                  { room: { house: { address: { contains: tok } } } },
                ]),
              },
            ],
          },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: 6,
          include: PUBLIC_POST_INCLUDE,
        })
      : []

  const sameAreaIdSet = new Set(sameAreaRows.map((p) => p.id))
  let similarPriceRows: RawPostWithRelations[] = []

  if (target.price !== null && Number(target.price) > 0) {
    const basePrice = Number(target.price)
    const minP = new Prisma.Decimal(Math.max(100_000, Math.round(basePrice * 0.75)).toFixed(2))
    const maxP = new Prisma.Decimal(Math.round(basePrice * 1.25).toFixed(2))
    const excludedIds = [postId, ...Array.from(sameAreaIdSet)]

    const candidates = await prisma.post.findMany({
      where: {
        AND: [
          ...publicVisibilityAnd,
          { id: { notIn: excludedIds } },
          { price: { gte: minP, lte: maxP } },
        ],
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: 18,
      include: PUBLIC_POST_INCLUDE,
    })

    similarPriceRows = candidates
      .sort(
        (a, b) =>
          Math.abs(Number(a.price ?? 0) - basePrice) - Math.abs(Number(b.price ?? 0) - basePrice)
      )
      .slice(0, 6)
  }

  const allIds = [...sameAreaRows.map((p) => p.id), ...similarPriceRows.map((p) => p.id)]
  const interactions = await getViewerInteractions(allIds, viewerId)

  return {
    areaName: detectedArea?.name ?? null,
    sameArea: sameAreaRows.map((p) => serializePost(p, interactions)),
    similarPrice: similarPriceRows.map((p) => serializePost(p, interactions)),
  }
}

/**
 * US-088: Toggle Like (unique user-post, atomic counter update).
 */
export async function toggleLike(actor: PostActor, postId: number) {
  const post = await prisma.post.findUnique({ where: { id: postId } })
  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  if (post.status !== 'PUBLISHED' && post.authorId !== actor.id) {
    throw new PostServiceError(400, 'POST_NOT_PUBLIC', 'Không thể thích bài đăng chưa xuất bản hoặc đã ẩn')
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.postLike.findUnique({
      where: { postId_userId: { postId, userId: actor.id } },
    })

    let liked: boolean
    if (existing) {
      await tx.postLike.delete({ where: { id: existing.id } })
      liked = false
    } else {
      await tx.postLike.create({ data: { postId, userId: actor.id } })
      liked = true
    }

    const likesCount = await tx.postLike.count({ where: { postId } })
    await tx.post.update({ where: { id: postId }, data: { likesCount } })
    return { postId, liked, likesCount }
  })
}

/**
 * US-089: Toggle Save (unique user-post) & list private saved posts.
 */
export async function toggleSave(actor: PostActor, postId: number) {
  const post = await prisma.post.findUnique({ where: { id: postId } })
  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  if (post.status !== 'PUBLISHED' && post.authorId !== actor.id) {
    throw new PostServiceError(400, 'POST_NOT_PUBLIC', 'Không thể lưu bài đăng chưa xuất bản hoặc đã ẩn')
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.savedPost.findUnique({
      where: { postId_userId: { postId, userId: actor.id } },
    })

    let saved: boolean
    if (existing) {
      await tx.savedPost.delete({ where: { id: existing.id } })
      saved = false
    } else {
      await tx.savedPost.create({ data: { postId, userId: actor.id } })
      saved = true
    }

    const savesCount = await tx.savedPost.count({ where: { postId } })
    await tx.post.update({ where: { id: postId }, data: { savesCount } })
    return { postId, saved, savesCount }
  })
}

export async function listSavedPosts(actor: PostActor) {
  const savedRows = await prisma.savedPost.findMany({
    where: {
      userId: actor.id,
      post: {
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      post: { include: PUBLIC_POST_INCLUDE },
    },
  })

  const posts = savedRows.map((r) => r.post)
  const interactions = await getViewerInteractions(
    posts.map((p) => p.id),
    actor.id
  )
  return posts.map((p) => serializePost(p, interactions))
}

/**
 * US-090: Comments & nested replies (parent validation, XSS sanitization, author management).
 */
export async function listComments(postId: number, viewer?: PostActor) {
  await getPostDetail(postId, viewer)

  const rows = await prisma.comment.findMany({
    where: { postId, isDeleted: false },
    orderBy: { createdAt: 'asc' },
    include: {
      author: { select: { id: true, fullName: true, avatarUrl: true } },
    },
  })

  return rows.map((c) => ({
    id: c.id,
    postId: c.postId,
    authorId: c.authorId,
    parentId: c.parentId,
    content: c.content,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    author: c.author,
  }))
}

export async function createComment(
  actor: PostActor,
  postId: number,
  input: { content: string; parentId?: number | string | null }
) {
  const post = await prisma.post.findUnique({ where: { id: postId } })
  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  if (post.status !== 'PUBLISHED' && post.authorId !== actor.id) {
    throw new PostServiceError(400, 'POST_NOT_PUBLIC', 'Không thể bình luận bài đăng chưa xuất bản hoặc đã ẩn')
  }

  const content = sanitizePlainText(String(input.content || ''))
  if (content.length < 1 || content.length > 1000) {
    throw new PostServiceError(400, 'INVALID_COMMENT', 'Nội dung bình luận phải từ 1 đến 1000 ký tự và không chứa mã HTML/script')
  }

  let parentId: number | null = null
  if (input.parentId !== undefined && input.parentId !== null && input.parentId !== '') {
    const parsedParent = Number(input.parentId)
    if (!Number.isInteger(parsedParent) || parsedParent <= 0) {
      throw new PostServiceError(400, 'INVALID_PARENT_COMMENT', 'Parent comment không hợp lệ')
    }
    const parent = await prisma.comment.findUnique({ where: { id: parsedParent } })
    if (!parent || parent.isDeleted || parent.postId !== postId) {
      throw new PostServiceError(400, 'INVALID_PARENT_COMMENT', 'Bình luận cha không tồn tại hoặc không thuộc bài đăng này')
    }
    parentId = parent.id
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: {
        postId,
        authorId: actor.id,
        parentId,
        content,
      },
      include: {
        author: { select: { id: true, fullName: true, avatarUrl: true } },
      },
    })
    const commentsCount = await tx.comment.count({ where: { postId, isDeleted: false } })
    await tx.post.update({ where: { id: postId }, data: { commentsCount } })
    return {
      id: created.id,
      postId: created.postId,
      authorId: created.authorId,
      parentId: created.parentId,
      content: created.content,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
      author: created.author,
    }
  })
}

export async function updateComment(actor: PostActor, commentId: number, contentInput: string) {
  const existing = await prisma.comment.findUnique({ where: { id: commentId } })
  if (!existing || existing.isDeleted) {
    throw new PostServiceError(404, 'COMMENT_NOT_FOUND', 'Không tìm thấy bình luận')
  }
  if (existing.authorId !== actor.id) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả bình luận mới được chỉnh sửa')
  }

  const content = sanitizePlainText(String(contentInput || ''))
  if (content.length < 1 || content.length > 1000) {
    throw new PostServiceError(400, 'INVALID_COMMENT', 'Nội dung bình luận phải từ 1 đến 1000 ký tự')
  }

  const updated = await prisma.comment.update({
    where: { id: commentId },
    data: { content },
    include: { author: { select: { id: true, fullName: true, avatarUrl: true } } },
  })
  return {
    id: updated.id,
    postId: updated.postId,
    authorId: updated.authorId,
    parentId: updated.parentId,
    content: updated.content,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
    author: updated.author,
  }
}

export async function deleteComment(actor: PostActor, commentId: number) {
  const existing = await prisma.comment.findUnique({
    where: { id: commentId },
    include: { post: { select: { authorId: true } } },
  })
  if (!existing || existing.isDeleted) {
    throw new PostServiceError(404, 'COMMENT_NOT_FOUND', 'Không tìm thấy bình luận')
  }

  const canDelete =
    existing.authorId === actor.id ||
    existing.post.authorId === actor.id ||
    actor.roles.includes('ADMIN')

  if (!canDelete) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Bạn không có quyền xóa bình luận này')
  }

  return prisma.$transaction(async (tx) => {
    await tx.comment.update({ where: { id: commentId }, data: { isDeleted: true } })
    const commentsCount = await tx.comment.count({ where: { postId: existing.postId, isDeleted: false } })
    await tx.post.update({ where: { id: existing.postId }, data: { commentsCount } })
    return { deleted: true, commentId, commentsCount }
  })
}

/**
 * US-082: Report a post (unique reporter-post).
 */
export async function reportPost(
  actor: PostActor,
  postId: number,
  input: { reason: string; detail?: string; severity?: string }
) {
  const post = await prisma.post.findUnique({ where: { id: postId } })
  if (!post || post.status !== 'PUBLISHED') {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng công khai để báo cáo')
  }
  if (post.authorId === actor.id) {
    throw new PostServiceError(400, 'CANNOT_REPORT_OWN_POST', 'Bạn không thể báo cáo bài đăng của chính mình')
  }
  const reason = sanitizePlainText(String(input.reason || ''))
  if (reason.length < 3 || reason.length > 100) {
    throw new PostServiceError(400, 'INVALID_REASON', 'Vui lòng chọn hoặc nhập lý do báo cáo (3–100 ký tự)')
  }
  const detail = input.detail ? sanitizePlainText(String(input.detail)).slice(0, 500) : null
  const sev = String(input.severity || 'MEDIUM').toUpperCase()
  const severity = ['LOW', 'MEDIUM', 'HIGH'].includes(sev) ? sev : 'MEDIUM'

  // US-111: repeated submissions are limited (max 10 reports / user / 24h)
  const recent = await prisma.postReport.count({
    where: { reporterId: actor.id, createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } },
  })
  if (recent >= 10) {
    throw new PostServiceError(429, 'REPORT_RATE_LIMITED', 'Bạn đã gửi quá nhiều báo cáo trong 24 giờ. Vui lòng thử lại sau.')
  }

  const existing = await prisma.postReport.findUnique({
    where: { postId_reporterId: { postId, reporterId: actor.id } },
  })
  if (existing) {
    throw new PostServiceError(409, 'ALREADY_REPORTED', 'Bạn đã báo cáo bài đăng này trước đó')
  }

  const report = await prisma.postReport.create({
    data: {
      postId,
      reporterId: actor.id,
      reason,
      detail,
      severity,
      status: 'OPEN',
    },
  })
  return {
    id: report.id,
    postId: report.postId,
    reason: report.reason,
    detail: report.detail,
    status: report.status,
    createdAt: report.createdAt,
  }
}

/**
 * Helper for landlord/CTV create-post form: list eligible AVAILABLE & non-hidden rooms the user can post.
 */
export async function listEligibleRoomsForPosting(actor: PostActor, roleContext?: string) {
  const allRoles = normalizePostingRoles(actor.roles)
  let nonAdminRoles = allRoles.filter(
    (r): r is 'LANDLORD' | 'COLLABORATOR' | 'TENANT' | 'SEEKER' => r !== 'ADMIN'
  )

  if (roleContext) {
    const normCtx = roleContext.trim().toUpperCase() === 'CTV' ? 'COLLABORATOR' : roleContext.trim().toUpperCase()
    if (normCtx === 'ADMIN') return []
    nonAdminRoles = nonAdminRoles.filter((r) => r === normCtx)
  }

  const houseConditions: Prisma.HouseWhereInput[] = []
  if (nonAdminRoles.includes('LANDLORD')) {
    houseConditions.push({ ownerId: actor.id })
  }
  if (nonAdminRoles.includes('COLLABORATOR')) {
    houseConditions.push({ collaborators: { some: { userId: actor.id, status: 'ACTIVE' } } })
  }

  if (houseConditions.length === 0) {
    return []
  }

  const where: Prisma.RoomWhereInput = {
    isHidden: false,
    status: 'AVAILABLE',
    contracts: { none: { status: 'ACTIVE' } },
    house: {
      status: 'ACTIVE',
      isDemo: false,
      OR: houseConditions,
    },
  }

  const rooms = await prisma.room.findMany({
    where,
    orderBy: [{ houseId: 'asc' }, { roomNumber: 'asc' }],
    select: {
      id: true,
      roomNumber: true,
      monthlyRent: true,
      area: true,
      capacity: true,
      house: { select: { id: true, name: true, address: true } },
      photos: { select: { id: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 10 },
    },
  })

  return rooms.map((r) => ({
    id: r.id,
    roomNumber: r.roomNumber,
    monthlyRent: r.monthlyRent,
    area: r.area,
    capacity: r.capacity,
    houseId: r.house.id,
    houseName: r.house.name,
    houseAddress: r.house.address,
    photoUrls: r.photos.map((p) => `/api/v1/posts/room-photos/${p.id}`),
  }))
}

export async function getSyncedRoomPhoto(photoId: number, viewer?: PostActor) {
  const photo = await prisma.roomPhoto.findUnique({
    where: { id: photoId },
    select: {
      content: true,
      contentType: true,
      room: {
        select: {
          houseId: true,
          isHidden: true,
          house: { select: { ownerId: true, status: true } },
          posts: {
            where: { status: 'PUBLISHED', moderationStatus: 'APPROVED' },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  })
  if (!photo) {
    throw new PostServiceError(404, 'PHOTO_NOT_FOUND', 'Không tìm thấy ảnh phòng')
  }

  const publiclyVisible =
    photo.room.house.status === 'ACTIVE' &&
    !photo.room.isHidden &&
    photo.room.posts.length > 0

  if (!publiclyVisible) {
    if (!viewer) {
      throw new PostServiceError(404, 'PHOTO_NOT_FOUND', 'Không tìm thấy ảnh phòng')
    }
    const isAdmin = viewer.roles.includes('ADMIN')
    const isOwner = photo.room.house.ownerId === viewer.id
    let isActiveCtv = false
    if (!isAdmin && !isOwner) {
      const collab = await prisma.houseCollaborator.findFirst({
        where: { userId: viewer.id, houseId: photo.room.houseId, status: 'ACTIVE' },
        select: { id: true },
      })
      isActiveCtv = Boolean(collab)
    }
    if (!isAdmin && !isOwner && !isActiveCtv) {
      throw new PostServiceError(404, 'PHOTO_NOT_FOUND', 'Không tìm thấy ảnh phòng')
    }
  }

  return { content: photo.content, contentType: photo.contentType, publiclyVisible }
}
