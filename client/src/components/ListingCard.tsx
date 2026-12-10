import { Link } from 'react-router-dom'
import Badge from './Badge'
import { MapPinIcon } from './Icons'
import type { MarketplacePost } from '../services/postApi'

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

export default function ListingCard({ post, layout = 'grid', selected = false, onSelect, onToggleLike, onToggleSave }: ListingCardProps) {
  const cover = post.photos[0]?.url || '/images/hero-residence.jpg'
  const meta = TYPE_META[post.type] || { label: post.type, variant: 'cyan' as const }

  const imageSection = (
    <Link
      to={`/posts/${post.id}`}
      className={`relative block overflow-hidden bg-slate-100 shrink-0 ${
        layout === 'list' ? 'w-full sm:w-64 aspect-[4/3] sm:aspect-auto' : 'aspect-[4/3]'
      }`}
    >
      <img
        src={cover}
        alt={post.title}
        loading="lazy"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
      />
      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
        <Badge label={meta.label} variant={meta.variant} />
        {post.roomType && <Badge label={post.roomType} variant="neutral" />}
      </div>
      {post.rating ? (
        <span className="absolute bottom-3 right-3 rounded-full bg-[#091A2B]/80 backdrop-blur-sm text-amber-300 text-xs font-bold px-2.5 py-1">
          ★ {post.rating}/5
        </span>
      ) : null}
    </Link>
  )

  return (
    <article
      onMouseEnter={() => onSelect?.(post.id)}
      className={`group rounded-2xl bg-white border overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 flex ${
        selected ? 'border-cyan-500 ring-2 ring-cyan-200' : 'border-slate-200/90 hover:border-cyan-200'
      } ${layout === 'list' ? 'flex-col sm:flex-row' : 'flex-col'}`}
    >
      {imageSection}

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/posts/${post.id}`}
              className="text-base font-bold text-slate-900 group-hover:text-cyan-700 transition-colors line-clamp-2"
            >
              {post.title}
            </Link>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {post.price !== null ? (
              <span className="text-lg font-extrabold text-[#0F2942]">
                {post.price.toLocaleString('vi-VN')} đ
                <span className="text-xs font-medium text-slate-500"> / tháng</span>
              </span>
            ) : (
              <span className="text-sm font-semibold text-slate-600">Chia sẻ kinh nghiệm</span>
            )}
            {post.area !== null && (
              <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                {post.area} m²
              </span>
            )}
          </div>

          <p className="flex items-center gap-1.5 text-xs text-slate-600 line-clamp-1">
            <MapPinIcon className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
            <span>{post.location}</span>
            {post.distanceLabel && (
              <span className="ml-auto shrink-0 rounded-full bg-cyan-50 border border-cyan-200 px-2 py-0.5 text-[11px] font-bold text-cyan-800">
                ~{post.distanceLabel}
              </span>
            )}
          </p>

          {post.shareScope && (
            <p className="text-xs text-cyan-800 bg-cyan-50 border border-cyan-100 rounded-lg px-2.5 py-1 line-clamp-1">
              Phạm vi ở ghép: {post.shareScope}
            </p>
          )}

          {post.amenities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {post.amenities.slice(0, 4).map((am) => (
                <span
                  key={am}
                  className="text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-full px-2.5 py-0.5"
                >
                  {am}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-3">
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
            <span>{post.commentsCount} bình luận</span>
          </div>

          <div className="flex items-center gap-2">
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(post.id)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                  post.isSaved
                    ? 'border-cyan-300 bg-cyan-50 text-cyan-800'
                    : 'border-slate-200 text-slate-600 hover:border-cyan-200 hover:text-cyan-700'
                }`}
              >
                {post.isSaved ? 'Đã lưu' : 'Lưu tin'}
              </button>
            )}
            <Link
              to={`/posts/${post.id}`}
              className="px-3 py-1 rounded-lg bg-[#0F2942] text-white font-semibold hover:bg-[#163A5C] transition-colors"
            >
              Xem chi tiết
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
