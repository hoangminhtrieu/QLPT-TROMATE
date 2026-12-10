import { Prisma, PrismaClient } from '@prisma/client'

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
    .replace(/\son\w+\s*=/gi, ' ')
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
    const isDataImage = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(url)

    if (!isHttp && !isLocalImage && !isDataImage) {
      throw new PostServiceError(
        400,
        'INVALID_PHOTO_FORMAT',
        'Ảnh phải là URL http(s), đường dẫn /images/ hợp lệ hoặc ảnh base64 (JPEG/PNG/WebP)'
      )
    }
    if (isDataImage && url.length > 2_000_000) {
      throw new PostServiceError(400, 'PHOTO_TOO_LARGE', 'Kích thước ảnh tải lên vượt quá giới hạn 1.5MB')
    }
    if ((isHttp || isLocalImage) && url.length > 1000) {
      throw new PostServiceError(400, 'PHOTO_URL_TOO_LONG', 'URL ảnh quá dài')
    }
    valid.push(url)
  }
  return valid
}

function parseOptionalPositiveDecimal(value: unknown, fieldName: string): Prisma.Decimal | null {
  if (value === undefined || value === null || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) {
    throw new PostServiceError(400, 'INVALID_NUMBER', `${fieldName} phải là số không âm hợp lệ`)
  }
  return new Prisma.Decimal(num.toFixed(2))
}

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

async function assertRoomEligibleForPost(roomId: number, actor: PostActor) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      house: { select: { id: true, ownerId: true, name: true, address: true, status: true } },
    },
  })

  if (!room) {
    throw new PostServiceError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng được liên kết')
  }

  const isAdmin = actor.roles.includes('ADMIN')
  const isOwner = room.house.ownerId === actor.id
  let isCollaborator = false

  if (!isAdmin && !isOwner) {
    const collab = await prisma.houseCollaborator.findFirst({
      where: { userId: actor.id, houseId: room.houseId, status: 'ACTIVE' },
    })
    isCollaborator = Boolean(collab)
  }

  if (!isAdmin && !isOwner && !isCollaborator) {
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
          name: true,
          address: true,
          status: true,
        },
      },
    },
  },
}

type RawPostWithRelations = Prisma.PostGetPayload<{ include: typeof PUBLIC_POST_INCLUDE }>

function serializePost(
  post: RawPostWithRelations,
  viewerState?: { likedIds: Set<number>; savedIds: Set<number> }
) {
  const mergedAmenities = Array.isArray(post.amenities)
    ? (post.amenities as string[])
    : []

  return {
    id: post.id,
    authorId: post.authorId,
    roomId: post.roomId,
    type: post.type,
    title: post.title,
    content: post.content,
    price: post.price !== null ? Number(post.price) : null,
    area: post.area !== null ? Number(post.area) : null,
    location: post.location,
    roomType: post.roomType,
    amenities: mergedAmenities,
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
    area?: number | string | null
    location?: string
    roomType?: string | null
    roomId?: number | string | null
    amenities?: string[]
    shareScope?: string | null
    rating?: number | string | null
    photos?: string[]
  }
) {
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
  let price = parseOptionalPositiveDecimal(input.price, 'Giá thuê')
  let area = parseOptionalPositiveDecimal(input.area, 'Diện tích')
  const photos = validatePhotoUrls(input.photos)
  const amenities = parseAmenities(input.amenities)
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
    const room = await assertRoomEligibleForPost(parsedRoomId, actor)
    linkedRoomId = room.id
    if (price === null) price = new Prisma.Decimal(Number(room.monthlyRent).toFixed(2))
    if (area === null && room.area !== null) area = new Prisma.Decimal(Number(room.area).toFixed(2))
    if (!location) location = room.house.address
  }

  // Type-specific rules
  let rating: number | null = null
  let moderationStatus: ModerationStatus = 'APPROVED'

  if (type === 'FOR_RENT') {
    const canPostForRent = actor.roles.some((r) => ['LANDLORD', 'CTV', 'ADMIN'].includes(r))
    if (!canPostForRent) {
      throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ Chủ trọ, Cộng tác viên hoặc Quản trị viên mới được đăng bài cho thuê')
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

  const created = await prisma.post.create({
    data: {
      authorId: actor.id,
      roomId: linkedRoomId,
      type,
      title,
      content,
      price,
      area,
      location,
      roomType,
      amenities: amenities && amenities.length > 0 ? amenities : Prisma.JsonNull,
      shareScope,
      rating,
      status: 'DRAFT', // US-081 AC: starts in DRAFT
      moderationStatus,
      photos: photos.length > 0
        ? {
            create: photos.map((url, idx) => ({ url, sortOrder: idx })),
          }
        : undefined,
    },
    include: PUBLIC_POST_INCLUDE,
  })

  return serializePost(created)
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
    area?: number | string | null
    location?: string
    roomType?: string | null
    amenities?: string[]
    shareScope?: string | null
    rating?: number | string | null
    photos?: string[]
  }
) {
  const existing = await prisma.post.findUnique({ where: { id: postId } })
  if (!existing) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  if (existing.authorId !== actor.id) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả mới có quyền chỉnh sửa bài đăng này')
  }

  const updateData: Prisma.PostUpdateInput = {}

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
    updateData.location = location
  }

  if (input.price !== undefined) {
    const price = parseOptionalPositiveDecimal(input.price, 'Giá thuê')
    if (existing.type === 'FOR_RENT' && (price === null || price.lte(0))) {
      throw new PostServiceError(400, 'PRICE_REQUIRED', 'Bài FOR_RENT bắt buộc có giá thuê lớn hơn 0')
    }
    updateData.price = price
  }

  if (input.area !== undefined) {
    updateData.area = parseOptionalPositiveDecimal(input.area, 'Diện tích')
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

  const validatedPhotos = input.photos !== undefined ? validatePhotoUrls(input.photos) : null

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

  return serializePost(updated)
}

/**
 * Publish a DRAFT/HIDDEN post (re-validating linked room eligibility).
 */
export async function publishPost(actor: PostActor, postId: number) {
  const existing = await prisma.post.findUnique({ where: { id: postId } })
  if (!existing) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }
  const isAdmin = actor.roles.includes('ADMIN')
  if (existing.authorId !== actor.id && !isAdmin) {
    throw new PostServiceError(403, 'FORBIDDEN', 'Chỉ tác giả mới có quyền xuất bản bài đăng này')
  }
  if (existing.status === 'CLOSED') {
    throw new PostServiceError(400, 'POST_CLOSED', 'Bài đăng đã đóng không thể xuất bản lại')
  }
  if (existing.roomId) {
    await assertRoomEligibleForPost(existing.roomId, actor)
  }

  const updated = await prisma.post.update({
    where: { id: postId },
    data: { status: 'PUBLISHED' },
    include: PUBLIC_POST_INCLUDE,
  })
  return serializePost(updated)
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
    minPrice?: string | number
    maxPrice?: string | number
    minArea?: string | number
    maxArea?: string | number
    sort?: string
    cursor?: string | number
    page?: string | number
    limit?: string | number
  },
  viewerId?: number
) {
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
          },
        },
      ],
    },
  ]

  if (query.type && POST_TYPES.includes(query.type.toUpperCase() as PostType)) {
    andConditions.push({ type: query.type.toUpperCase() })
  }

  if (query.roomType && query.roomType.trim()) {
    andConditions.push({ roomType: query.roomType.trim() })
  }

  const loc = (query.location || query.region || '').trim()
  if (loc) {
    andConditions.push({
      OR: [
        { location: { contains: loc } },
        { room: { house: { address: { contains: loc } } } },
      ],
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

  const sort = query.sort || 'newest'
  let orderBy: Prisma.PostOrderByWithRelationInput[] = [{ id: 'desc' }]
  if (sort === 'price_asc') orderBy = [{ price: 'asc' }, { id: 'desc' }]
  else if (sort === 'price_desc') orderBy = [{ price: 'desc' }, { id: 'desc' }]
  else if (sort === 'area_desc') orderBy = [{ area: 'desc' }, { id: 'desc' }]

  const baseWhere: Prisma.PostWhereInput = { AND: andConditions }
  const total = await prisma.post.count({ where: baseWhere })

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

  const hasMore = rows.length > limit
  const sliced = hasMore ? rows.slice(0, limit) : rows
  const nextCursor = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null

  const interactions = await getViewerInteractions(
    sliced.map((p) => p.id),
    viewerId
  )

  return {
    items: sliced.map((p) => serializePost(p, interactions)),
    total,
    page,
    limit,
    hasMore,
    nextCursor,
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

  const interactions = await getViewerInteractions(
    rows.map((p) => p.id),
    actor.id
  )
  return rows.map((p) => serializePost(p, interactions))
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
    !linkedRoomUnavailable

  if (!isPubliclyVisible && !isAuthorOrAdmin) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Bài đăng không tồn tại hoặc đã bị ẩn')
  }

  const interactions = await getViewerInteractions([post.id], viewer?.id)
  return serializePost(post, interactions)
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
  input: { reason: string; detail?: string }
) {
  const post = await prisma.post.findUnique({ where: { id: postId } })
  if (!post || post.status !== 'PUBLISHED') {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng công khai để báo cáo')
  }
  const reason = sanitizePlainText(String(input.reason || ''))
  if (reason.length < 3 || reason.length > 100) {
    throw new PostServiceError(400, 'INVALID_REASON', 'Vui lòng chọn hoặc nhập lý do báo cáo (3–100 ký tự)')
  }
  const detail = input.detail ? sanitizePlainText(String(input.detail)).slice(0, 500) : null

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
export async function listEligibleRoomsForPosting(actor: PostActor) {
  const isAdmin = actor.roles.includes('ADMIN')
  const where: Prisma.RoomWhereInput = {
    isHidden: false,
    status: 'AVAILABLE',
    house: { status: 'ACTIVE' },
  }

  if (!isAdmin) {
    where.house = {
      status: 'ACTIVE',
      OR: [
        { ownerId: actor.id },
        { collaborators: { some: { userId: actor.id, status: 'ACTIVE' } } },
      ],
    }
  }

  const rooms = await prisma.room.findMany({
    where,
    orderBy: [{ houseId: 'asc' }, { roomNumber: 'asc' }],
    include: {
      house: { select: { id: true, name: true, address: true } },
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
  }))
}
