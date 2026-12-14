import { MouseEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from './Badge'
import { BookmarkIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, MapPinIcon, PhotoIcon, ShieldCheckIcon } from './Icons'
import type { MarketplacePost } from '../services/postApi'
import { useCompareRooms } from '../services/compareStore'

interface ListingCardProps {
  post: MarketplacePost
  layout?: 'grid' | 'list'
  selected?: boolean
  onSelect?: (postId: number) => void
  onToggleLike?: (postId: number) => void
  onToggleSave?: (postId: number) => void
}

const TYPE_META: Record<string, { label: string; variant: 'cyan' | 'info' | 'warning' }> = {
  FOR_RENT: { label: 'Cho thuê', variant: 'cyan' },
  ROOMMATE: { label: 'Ở ghép', variant: 'info' },
  REVIEW: { label: 'Review', variant: 'warning' },
}

function formatUpdatedShort(iso: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ''
  return dt.toLocaleDateString('vi-VN')
}

export default function ListingCard({
  post,
  layout = 'grid',
  selected = false,
  onSelect,
  onToggleLike,
  onToggleSave,
}: ListingCardProps) {
  const photos = post.photos.length > 0 ? post.photos : [{ id: 0, url: '/images/hero-residence.jpg', sortOrder: 0 }]
  const [photoIdx, setPhotoIdx] = useState(0)
  const safeIdx = photoIdx < photos.length ? photoIdx : 0
  const cover = photos[safeIdx]?.url || '/images/hero-residence.jpg'
  const meta = TYPE_META[post.type] || { label: post.type, variant: 'cyan' as const }
  const { isSelected: isComparing, toggle: toggleCompare } = useCompareRooms()
  const inCompare = post.type === 'FOR_RENT' && isComparing(post.id)

  function handleStepPhoto(e: MouseEvent, delta: number) {
    e.preventDefault()
    e.stopPropagation()
    setPhotoIdx((prev) => (prev + delta + photos.length) % photos.length)
  }

  const isRoomAvailable = !post.room || post.room.status === 'AVAILABLE'

  const imageSection = (
    <div
      className={`relative overflow-hidden bg-slate-100 shrink-0 ${
        layout === 'list' ? 'w-full sm:w-72 aspect-[16/10] sm:aspect-auto sm:min-h-[215px]' : 'aspect-[16/10]'
      }`}
    >
      <Link to={`/posts/${post.id}`} className="block w-full h-full">
        <img
          src={cover}
          alt={post.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#091A2B]/60 via-transparent to-[#091A2B]/15 pointer-events-none" />
      </Link>

      {/* Top Badges */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap gap-1.5">
          {post.isDemo && <Badge label="DEMO" variant="warning" />}
          <Badge label={meta.label} variant={meta.variant} />
          {post.roomType && <Badge label={post.roomType} variant="neutral" />}
          {post.trustSummary?.hasVerifiedBadge && (
            <Badge label={post.trustSummary.badgeLabel} variant="success" />
          )}
        </div>

        {post.type === 'FOR_RENT' && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-md border ${
              isRoomAvailable
                ? 'bg-emerald-500/90 text-white border-emerald-300/60'
                : 'bg-slate-800/85 text-slate-200 border-slate-600'
            }`}
          >
            {isRoomAvailable ? 'Còn phòng' : 'Đã giữ chỗ'}
          </span>
        )}
      </div>

      {/* Multi-photo controls */}
      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => handleStepPhoto(e, -1)}
            aria-label="Ảnh trước"
            className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#091A2B]/70 hover:bg-[#091A2B] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
          >
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => handleStepPhoto(e, 1)}
            aria-label="Ảnh tiếp theo"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#091A2B]/70 hover:bg-[#091A2B] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
          >
            <ChevronRightIcon className="w-4 h-4" />
          </button>

          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-1">
              {photos.slice(0, 5).map((ph, idx) => (
                <span
                  key={ph.id || idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === safeIdx ? 'w-4 bg-cyan-300' : 'w-1.5 bg-white/65'
                  }`}
                />
              ))}
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#091A2B]/75 backdrop-blur-sm text-white text-[11px] font-semibold px-2 py-0.5">
              <PhotoIcon className="w-3 h-3 text-cyan-300" />
              <span>
                {safeIdx + 1}/{photos.length}
              </span>
            </span>
          </div>
        </>
      )}

      {post.rating ? (
        <span className="absolute bottom-2.5 right-3 rounded-full bg-[#091A2B]/80 backdrop-blur-sm text-amber-300 text-xs font-bold px-2.5 py-0.5">
          ★ {post.rating}/5
        </span>
      ) : null}
    </div>
  )

  return (
    <article
      onMouseEnter={() => onSelect?.(post.id)}
      className={`group rounded-2xl bg-white border overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex ${
        selected ? 'border-cyan-500 ring-2 ring-cyan-200' : 'border-slate-200/90 hover:border-cyan-300'
      } ${layout === 'list' ? 'flex-col sm:flex-row' : 'flex-col'}`}
    >
      {imageSection}

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3 min-w-0">
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/posts/${post.id}`}
              className="text-base font-bold text-slate-900 group-hover:text-cyan-700 transition-colors line-clamp-2 leading-snug"
            >
              {post.title}
            </Link>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
            {post.price !== null ? (
              <span className="text-lg font-extrabold text-[#0F2942]">
                {post.price.toLocaleString('vi-VN')} đ
                <span className="text-xs font-medium text-slate-500"> / tháng</span>
              </span>
            ) : (
              <span className="text-sm font-semibold text-slate-600">Chia sẻ kinh nghiệm</span>
            )}
            {post.area !== null && (
              <span className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md">
                {post.area} m²
              </span>
            )}
            {post.depositAmount !== null && post.depositAmount !== undefined && post.depositAmount > 0 && (
              <span className="text-[11px] font-semibold text-cyan-800 bg-cyan-50 border border-cyan-100 px-2 py-0.5 rounded-md">
                Cọc {(post.depositAmount / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr
              </span>
            )}
          </div>

          <p className="flex items-center gap-1.5 text-xs text-slate-600">
            <MapPinIcon className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
            <span className="line-clamp-1">{post.location}</span>
            {post.distanceLabel && (
              <span className="ml-auto shrink-0 rounded-full bg-cyan-50 border border-cyan-200 px-2 py-0.5 text-[11px] font-bold text-cyan-800">
                ~{post.distanceLabel}
              </span>
            )}
          </p>

          {layout === 'list' && post.content && (
            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{post.content}</p>
          )}

          {post.shareScope && (
            <p className="text-xs text-cyan-800 bg-cyan-50 border border-cyan-100 rounded-lg px-2.5 py-1 line-clamp-1">
              Phạm vi ở ghép: {post.shareScope}
            </p>
          )}

          {post.amenities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {post.amenities.slice(0, layout === 'list' ? 6 : 4).map((am) => (
                <span
                  key={am}
                  className="text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-full px-2.5 py-0.5"
                >
                  {am}
                </span>
              ))}
              {post.amenities.length > (layout === 'list' ? 6 : 4) && (
                <span className="text-[11px] font-semibold text-slate-500 px-1.5 py-0.5">
                  +{post.amenities.length - (layout === 'list' ? 6 : 4)}
                </span>
              )}
            </div>
          )}

          {/* US-126, US-128, US-134: Compact Vacancy Source, Freshness & Stale Warning on Marketplace Card */}
          {post.type === 'FOR_RENT' && post.trustSummary && (
            <div
              className={`rounded-xl border px-2.5 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-1.5 ${
                post.trustSummary.isStale
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : post.trustSummary.hasVerifiedBadge
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200/80 text-slate-600'
              }`}
            >
              <span className="inline-flex items-center gap-1 font-semibold truncate">
                <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {post.trustSummary.isStale
                    ? `Quá hạn xác nhận (${post.trustSummary.daysSinceConfirmed} ngày)`
                    : post.trustSummary.confirmedSourceLabel}
                </span>
              </span>
              <span className="text-[10px] font-medium shrink-0">
                {post.trustSummary.daysSinceConfirmed === 0
                  ? 'Hôm nay'
                  : `${post.trustSummary.daysSinceConfirmed} ngày trước`}
              </span>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-3 min-w-0">
            {onToggleLike ? (
              <button
                type="button"
                onClick={() => onToggleLike(post.id)}
                className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                  post.isLiked ? 'text-rose-600' : 'text-slate-600 hover:text-rose-600'
                }`}
                aria-label={`Thích bài ${post.title}`}
              >
                <span>{post.isLiked ? '♥' : '♡'}</span>
                <span>{post.likesCount}</span>
              </button>
            ) : (
              <span>♡ {post.likesCount}</span>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 truncate">
              <ClockIcon className="w-3 h-3 shrink-0" />
              <span>{formatUpdatedShort(post.updatedAt)}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {post.type === 'FOR_RENT' && (
              <button
                type="button"
                data-testid={`compare-toggle-${post.id}`}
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
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                  inCompare
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-600 hover:border-cyan-300 hover:text-cyan-800'
                }`}
              >
                <span>{inCompare ? '✓ Đang so sánh' : '+ So sánh'}</span>
              </button>
            )}
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(post.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                  post.isSaved
                    ? 'border-cyan-300 bg-cyan-50 text-cyan-800'
                    : 'border-slate-200 text-slate-600 hover:border-cyan-200 hover:text-cyan-700'
                }`}
              >
                <BookmarkIcon className="w-3.5 h-3.5" />
                <span>{post.isSaved ? 'Đã lưu' : 'Lưu tin'}</span>
              </button>
            )}
            <Link
              to={`/posts/${post.id}`}
              className="px-3 py-1 rounded-lg bg-[#0F2942] hover:bg-[#163A5C] text-white font-semibold transition-colors"
            >
              Xem chi tiết
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
