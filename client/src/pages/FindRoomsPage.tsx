import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import ListingCard from '../components/ListingCard'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import { ChevronRightIcon, GridIcon, MapPinIcon, SearchIcon } from '../components/Icons'
import Layout from '../components/Layout'
import { useAuth } from '../services/authContext'
import {
  areaRangeFromPreset,
  fetchPublicPosts,
  MarketplacePost,
  priceRangeFromPreset,
  toggleLikeApi,
  toggleSaveApi,
} from '../services/postApi'

const filters = [
  { key: 'q', label: 'Từ khóa', placeholder: 'Ví dụ: gần trường, có gác' },
  { key: 'region', label: 'Khu vực', placeholder: 'Nhập quận, phường hoặc thành phố' },
  { key: 'postType', label: 'Loại bài đăng', options: ['FOR_RENT', 'ROOMMATE', 'REVIEW'] },
  { key: 'price', label: 'Giá thuê / tháng', options: ['Dưới 3 triệu', '3 - 5 triệu', '5 - 8 triệu', 'Trên 8 triệu'] },
  { key: 'area', label: 'Diện tích', options: ['Dưới 20 m²', '20 - 35 m²', '35 - 50 m²', 'Trên 50 m²'] },
  { key: 'type', label: 'Loại phòng', options: ['Phòng đơn', 'Studio', 'Căn hộ mini', 'Phòng ở ghép'] },
] as const

const POST_TYPE_LABELS: Record<string, string> = {
  FOR_RENT: 'Cho thuê phòng',
  ROOMMATE: 'Tìm người ở ghép',
  REVIEW: 'Review phòng trọ',
}

const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp đến cao' },
  { value: 'price_desc', label: 'Giá cao đến thấp' },
  { value: 'area_desc', label: 'Diện tích lớn nhất' },
]

export default function FindRoomsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { key } = useLocation()
  const hero = useRef<HTMLDivElement>(null)
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [sortBy, setSortBy] = useState('newest')
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)

  const [posts, setPosts] = useState<MarketplacePost[]>([])
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const applied = filters.flatMap((filter) => {
    const value = params.get(filter.key)?.trim()
    if (!value || ('options' in filter && !filter.options.some((option) => option === value))) return []
    return [{ key: filter.key, label: filter.label, value: value.slice(0, 120) }]
  })

  const buildQueryParams = useCallback(
    (cursor?: number | null) => {
      const q = params.get('q')?.trim() || undefined
      const region = params.get('region')?.trim() || undefined
      const postType = params.get('postType')?.trim() || undefined
      const roomType = params.get('type')?.trim() || undefined
      const pricePreset = params.get('price')?.trim() || ''
      const areaPreset = params.get('area')?.trim() || ''
      const minPriceParam = params.get('minPrice')?.trim()
      const maxPriceParam = params.get('maxPrice')?.trim()

      const presetPrice = priceRangeFromPreset(pricePreset)
      const presetArea = areaRangeFromPreset(areaPreset)

      return {
        q,
        region,
        type: postType,
        roomType,
        minPrice: minPriceParam ? Number(minPriceParam) : presetPrice.minPrice,
        maxPrice: maxPriceParam ? Number(maxPriceParam) : presetPrice.maxPrice,
        minArea: presetArea.minArea,
        maxArea: presetArea.maxArea,
        sort: sortBy,
        limit: 12,
        cursor: cursor ?? undefined,
      }
    },
    [params, sortBy]
  )

  useEffect(() => {
    pageHeading.current?.focus({ preventScroll: true })
    hero.current?.scrollIntoView?.({ block: 'start' })
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    fetchPublicPosts(buildQueryParams(null))
      .then((res) => {
        if (cancelled) return
        setPosts(res.items)
        setTotal(res.total)
        setHasMore(res.hasMore)
        setNextCursor(res.nextCursor)
      })
      .catch((err: any) => {
        if (cancelled) return
        setError(err?.response?.data?.error?.message || 'Không thể tải danh sách tin đăng lúc này.')
        setPosts([])
        setTotal(0)
        setHasMore(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [buildQueryParams])

  async function handleLoadMore() {
    if (!hasMore || !nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      const res = await fetchPublicPosts(buildQueryParams(nextCursor))
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id))
        const fresh = res.items.filter((p) => !seen.has(p.id))
        return [...prev, ...fresh]
      })
      setHasMore(res.hasMore)
      setNextCursor(res.nextCursor)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải thêm tin đăng.')
    } finally {
      setLoadingMore(false)
    }
  }

  async function handleToggleLike(postId: number) {
    if (!user) {
      navigate('/login')
      return
    }
    try {
      const res = await toggleLikeApi(postId)
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isLiked: res.liked, likesCount: res.likesCount } : p))
      )
    } catch {
      // ignore transient error
    }
  }

  async function handleToggleSave(postId: number) {
    if (!user) {
      navigate('/login')
      return
    }
    try {
      const res = await toggleSaveApi(postId)
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isSaved: res.saved, savesCount: res.savesCount } : p))
      )
    } catch {
      // ignore transient error
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const filter of filters) {
      const value = String(form.get(filter.key) ?? '').trim()
      if (value) next.set(filter.key, value)
    }
    const minPrice = String(form.get('minPrice') ?? '').trim()
    const maxPrice = String(form.get('maxPrice') ?? '').trim()
    if (minPrice) next.set('minPrice', minPrice)
    if (maxPrice) next.set('maxPrice', maxPrice)
    setParams(next)
    setMobileFilterOpen(false)
    resultHeading.current?.focus()
  }

  function removeFilter(name: string) {
    const next = new URLSearchParams(params)
    next.delete(name)
    setParams(next)
    resultHeading.current?.focus()
  }

  function resetAllFilters() {
    setParams({})
    setMobileFilterOpen(false)
    resultHeading.current?.focus()
  }

  const renderFilterFields = (idPrefix: string) => (
    <>
      {filters.map((filter) => {
        const current = applied.find((item) => item.key === filter.key)?.value ?? ''
        return (
          <div key={filter.key} className="form-group">
            <label htmlFor={`${idPrefix}-${filter.key}`} className="label">{filter.label}</label>
            {'options' in filter ? (
              <select
                id={`${idPrefix}-${filter.key}`}
                name={filter.key}
                defaultValue={current}
                className="input-field min-h-11 bg-slate-50 focus:bg-white"
              >
                <option value="">Tất cả</option>
                {filter.options.map((option) => (
                  <option key={option} value={option}>
                    {POST_TYPE_LABELS[option] || option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={`${idPrefix}-${filter.key}`}
                name={filter.key}
                defaultValue={current}
                maxLength={120}
                placeholder={filter.placeholder}
                type={filter.key === 'q' ? 'search' : 'text'}
                className="input-field min-h-11 bg-slate-50 focus:bg-white"
              />
            )}
          </div>
        )
      })}

      <div className="grid grid-cols-2 gap-2">
        <div className="form-group">
          <label htmlFor={`${idPrefix}-minPrice`} className="label">Giá từ (đ)</label>
          <input
            id={`${idPrefix}-minPrice`}
            name="minPrice"
            type="number"
            min={0}
            step={100000}
            defaultValue={params.get('minPrice') ?? ''}
            placeholder="0"
            className="input-field min-h-11 bg-slate-50 focus:bg-white"
          />
        </div>
        <div className="form-group">
          <label htmlFor={`${idPrefix}-maxPrice`} className="label">Đến (đ)</label>
          <input
            id={`${idPrefix}-maxPrice`}
            name="maxPrice"
            type="number"
            min={0}
            step={100000}
            defaultValue={params.get('maxPrice') ?? ''}
            placeholder="10000000"
            className="input-field min-h-11 bg-slate-50 focus:bg-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" className="min-h-11 flex-1">Áp dụng bộ lọc</Button>
        <Button type="button" variant="secondary" className="min-h-11" onClick={resetAllFilters}>
          Xóa bộ lọc
        </Button>
      </div>
    </>
  )

  return (
    <Layout showSidebar={false}>
      <div className="bg-[#F8FAFC] min-h-screen pb-20">
        {/* Editorial Header Banner */}
        <div ref={hero} className="relative scroll-mt-16 bg-[#0F2942] text-white overflow-hidden">
          <img
            src="/images/district-hcm.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#091A2B]/95 via-[#0F2942]/85 to-[#0F2942]/70" />
          <div className="relative page-container py-10 sm:py-12">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-300 mb-3">
              <Link to="/" className="hover:text-white transition-colors">Trang chủ</Link>
              <ChevronRightIcon className="w-3.5 h-3.5" />
              <span className="text-cyan-300 font-medium">Tìm phòng trọ</span>
            </nav>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge label="Marketplace · Hoạt động thật" variant="success" />
                  <span className="text-xs text-slate-300">Dữ liệu thực từ MySQL · Phân trang & lọc giá/khu vực</span>
                </div>
                <h1
                  ref={pageHeading}
                  tabIndex={-1}
                  className="text-2xl sm:text-4xl font-bold text-white tracking-tight outline-none"
                >
                  Tìm phòng trọ & cộng đồng TrọMate
                </h1>
                <p className="text-sm sm:text-base text-slate-200 mt-1.5 max-w-2xl">
                  Khám phá phòng cho thuê, tìm người ở ghép và đánh giá thực tế. Chỉ hiển thị tin đã xuất bản và phòng còn trống.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {user ? (
                  <Link
                    to="/marketplace"
                    className="inline-flex items-center justify-center rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#091A2B] font-semibold px-4 py-2.5 text-sm transition-colors"
                  >
                    Đăng tin / Quản lý tin
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#091A2B] font-semibold px-4 py-2.5 text-sm transition-colors"
                  >
                    Đăng nhập để đăng tin
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Main Workspace */}
        <div className="page-container pt-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Desktop Filter Sidebar */}
            <aside className="hidden lg:block lg:col-span-3 sticky top-20">
              <Card title="Bộ lọc tìm kiếm">
                <form key={key} onSubmit={applyFilters} className="space-y-4">
                  {renderFilterFields('desktop')}
                </form>
              </Card>
            </aside>

            {/* Results Area */}
            <section className="lg:col-span-9 space-y-5">
              {/* Top Controls Bar */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen(true)}
                    className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <SearchIcon className="w-4 h-4 text-cyan-700" />
                    <span>Bộ lọc{applied.length > 0 ? ` (${applied.length})` : ''}</span>
                  </button>
                  <h2
                    ref={resultHeading}
                    tabIndex={-1}
                    className="text-sm sm:text-base font-bold text-slate-900 outline-none"
                  >
                    {loading ? 'Đang tải tin đăng...' : `${total} tin đăng công khai`}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="sr-only" htmlFor="sort-posts">Sắp xếp</label>
                  <select
                    id="sort-posts"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>

                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      aria-label="Hiển thị dạng lưới"
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        viewMode === 'grid' ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <GridIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      aria-label="Hiển thị dạng danh sách"
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        viewMode === 'list' ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <MapPinIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Filter Chips */}
              {applied.length > 0 && (
                <ul aria-label="Tiêu chí đã chọn" className="flex flex-wrap items-center gap-2">
                  {applied.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => removeFilter(item.key)}
                        aria-label={`Bỏ tiêu chí ${item.label}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-cyan-50 border border-cyan-200 px-3 py-1 text-xs font-semibold text-cyan-900 hover:bg-cyan-100"
                      >
                        <span>{item.label}: {POST_TYPE_LABELS[item.value] || item.value}</span>
                        <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {error && <ErrorMessage message={error} />}

              {/* Loading Skeleton */}
              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                      <Skeleton className="h-44 w-full rounded-xl" />
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  ))}
                </div>
              ) : posts.length === 0 ? (
                <Card>
                  <EmptyState
                    title="Chưa có tin đăng phù hợp"
                    description={
                      applied.length > 0
                        ? 'Không tìm thấy tin đăng công khai nào khớp với bộ lọc hiện tại. Hãy thử nới rộng khoảng giá hoặc khu vực.'
                        : 'Hiện chưa có tin đăng công khai nào trong hệ thống. Chủ trọ hoặc người dùng có thể tạo và xuất bản tin đầu tiên.'
                    }
                    action={
                      <div className="flex flex-wrap justify-center gap-2">
                        {applied.length > 0 && (
                          <Button variant="secondary" onClick={resetAllFilters}>
                            Xóa bộ lọc
                          </Button>
                        )}
                        <Link
                          to={user ? '/marketplace' : '/login'}
                          className="inline-flex items-center justify-center rounded-xl bg-[#0F2942] text-white px-4 py-2 text-sm font-semibold hover:bg-[#163A5C]"
                        >
                          {user ? 'Đăng tin ngay' : 'Đăng nhập để đăng tin'}
                        </Link>
                      </div>
                    }
                  />
                </Card>
              ) : (
                <>
                  <div
                    className={
                      viewMode === 'grid'
                        ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5'
                        : 'flex flex-col gap-4'
                    }
                  >
                    {posts.map((post) => (
                      <ListingCard
                        key={post.id}
                        post={post}
                        layout={viewMode}
                        onToggleLike={handleToggleLike}
                        onToggleSave={handleToggleSave}
                      />
                    ))}
                  </div>

                  {hasMore && (
                    <div className="flex justify-center pt-4">
                      <Button variant="secondary" onClick={handleLoadMore} loading={loadingMore}>
                        Tải thêm tin đăng
                      </Button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>

        {/* Mobile Filter Modal */}
        {mobileFilterOpen && (
          <ModalDialog
            isOpen={mobileFilterOpen}
            onClose={() => setMobileFilterOpen(false)}
            title="Bộ lọc tìm phòng"
          >
            <form key={`mob-${key}`} onSubmit={applyFilters} className="space-y-4">
              {renderFilterFields('mobile')}
            </form>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
