import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import { ChevronRightIcon, GridIcon, MapPinIcon, SearchIcon } from '../components/Icons'
import Layout from '../components/Layout'

const filters = [
  { key: 'q', label: 'Từ khóa', placeholder: 'Ví dụ: gần trường, có gác' },
  { key: 'region', label: 'Khu vực', placeholder: 'Nhập quận, phường hoặc thành phố' },
  { key: 'price', label: 'Giá thuê / tháng', options: ['Dưới 3 triệu', '3 - 5 triệu', '5 - 8 triệu', 'Trên 8 triệu'] },
  { key: 'area', label: 'Diện tích', options: ['Dưới 20 m²', '20 - 35 m²', '35 - 50 m²', 'Trên 50 m²'] },
  { key: 'type', label: 'Loại phòng', options: ['Phòng đơn', 'Studio', 'Căn hộ mini', 'Phòng ở ghép'] },
] as const

const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp đến cao' },
  { value: 'price_desc', label: 'Giá cao đến thấp' },
  { value: 'area_desc', label: 'Diện tích lớn nhất' },
]

export default function FindRoomsPage() {
  const [params, setParams] = useSearchParams()
  const { key } = useLocation()
  const hero = useRef<HTMLDivElement>(null)
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [sortBy, setSortBy] = useState('newest')
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)
  const [showPreviewLayout, setShowPreviewLayout] = useState(false)

  const applied = filters.flatMap((filter) => {
    const value = params.get(filter.key)?.trim()
    if (!value || ('options' in filter && !filter.options.some((option) => option === value))) return []
    return [{ key: filter.key, label: filter.label, value: value.slice(0, 120) }]
  })

  useEffect(() => {
    pageHeading.current?.focus({ preventScroll: true })
    hero.current?.scrollIntoView?.({ block: 'start' })
  }, [])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const filter of filters) {
      const value = String(form.get(filter.key) ?? '').trim()
      if (value) next.set(filter.key, value)
    }
    setParams(next)
    setMobileFilterOpen(false)
    resultHeading.current?.focus()
  }

  function removeFilter(name: string) {
    setParams(new URLSearchParams(applied.filter((filter) => filter.key !== name).map(({ key, value }) => [key, value])))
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
                {filter.options.map((option) => <option key={option}>{option}</option>)}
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
      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" className="min-h-11 flex-1">Xem tiêu chí</Button>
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
            alt="Toàn cảnh khu vực dân cư TP.HCM"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#091A2B]/95 via-[#0F2942]/80 to-[#0F2942]/45" />
          <div className="relative page-container py-10 sm:py-14">
            <nav aria-label="Vị trí trang" className="mb-4 flex items-center gap-2 text-xs font-medium text-slate-300">
              <Link to="/" className="hover:text-white">Trang chủ</Link>
              <ChevronRightIcon aria-hidden="true" className="w-3.5 h-3.5" />
              <span aria-current="page" className="text-cyan-300">Tìm phòng</span>
            </nav>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 ref={pageHeading} tabIndex={-1} className="text-3xl sm:text-5xl font-extrabold text-white outline-none tracking-tight">
                  Tìm phòng trọ
                </h1>
                <p className="mt-2.5 max-w-xl text-sm sm:text-base text-slate-200 leading-relaxed">
                  Lọc theo khu vực, ngân sách, diện tích và loại hình phòng. Mọi tiêu chí được lưu trực tiếp trên URL để bạn dễ dàng chia sẻ.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge label="Marketplace · Sprint 09 & 11" variant="warning" />
              </div>
            </div>
          </div>
        </div>

        {/* Main Marketplace Shell */}
        <div className="page-container pt-8">
          {/* Mobile Filter Trigger Bar */}
          <div className="md:hidden mb-4 flex items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setMobileFilterOpen(true)} className="flex-1">
              <span className="inline-flex items-center gap-2">
                <SearchIcon className="w-4 h-4 text-cyan-700" />
                <span>Bộ lọc ({applied.length})</span>
              </span>
            </Button>
            <select
              aria-label="Sắp xếp tin đăng"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-field !w-auto text-xs"
            >
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          <div className="grid items-start gap-6 md:grid-cols-[minmax(17rem,19.5rem)_minmax(0,1fr)]">
            {/* Desktop Filter Sidebar */}
            <aside className="hidden md:block sticky top-20">
              <form
                key={key}
                onSubmit={applyFilters}
                aria-labelledby="room-filters-heading"
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-slate-900">
                    <SearchIcon aria-hidden="true" className="h-5 w-5 text-cyan-700" />
                    <h2 id="room-filters-heading" className="text-base font-bold">Bộ lọc tìm phòng</h2>
                  </div>
                  {applied.length > 0 && <Badge label={`${applied.length} lọc`} variant="cyan" />}
                </div>
                {renderFilterFields('room-filter')}
              </form>

              {/* Map Readiness Callout */}
              <Card muted className="mt-4 !p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <MapPinIcon className="w-4 h-4 text-cyan-700" />
                    Bản đồ khu vực
                  </span>
                  <Badge label="Sprint 11" variant="neutral" />
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Chế độ xem bản đồ Leaflet + OpenStreetMap sẽ kích hoạt khi API tìm kiếm không gian hoàn tất ở Sprint 11.
                </p>
              </Card>
            </aside>

            {/* Results Area */}
            <section aria-labelledby="room-result-heading" className="min-w-0 space-y-5">
              {/* Toolbar: Count, Sort, Grid/List View Toggle */}
              <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h2 id="room-result-heading" ref={resultHeading} tabIndex={-1} className="scroll-mt-20 text-lg sm:text-xl font-bold text-slate-900 outline-none">
                    Tin đăng công khai
                  </h2>
                  <Badge label="Đang phát triển" variant="warning" />
                </div>

                <div className="hidden md:flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                    <span>Sắp xếp:</span>
                    <select
                      aria-label="Sắp xếp tin đăng"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    >
                      {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </label>

                  <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50" role="group" aria-label="Chế độ hiển thị">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      aria-pressed={viewMode === 'grid'}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${viewMode === 'grid' ? 'bg-[#0F2942] text-white' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      Lưới
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      aria-pressed={viewMode === 'list'}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${viewMode === 'list' ? 'bg-[#0F2942] text-white' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      Danh sách
                    </button>
                  </div>
                </div>
              </div>

              {/* Applied Filters Chips */}
              <div aria-live="polite" className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-slate-600">
                    {applied.length ? `Đang áp dụng ${applied.length} tiêu chí lọc:` : 'Bạn chưa chọn tiêu chí lọc nào.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPreviewLayout((v) => !v)}
                    className="text-xs font-semibold text-cyan-700 hover:text-cyan-800"
                  >
                    {showPreviewLayout ? 'Ẩn khung bố cục thẻ' : 'Xem khung bố cục thẻ (Skeleton)'}
                  </button>
                </div>

                {applied.length > 0 && (
                  <ul aria-label="Tiêu chí đã chọn" className="mt-3 flex flex-wrap gap-2">
                    {applied.map(({ key: name, label, value }) => (
                      <li key={name} className="max-w-full">
                        <button
                          type="button"
                          onClick={() => removeFilter(name)}
                          aria-label={`Bỏ tiêu chí ${label}: ${value}`}
                          className="inline-flex max-w-full items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50 px-3.5 py-1.5 text-left text-xs font-semibold text-cyan-900 hover:bg-cyan-100 transition-colors"
                        >
                          <span className="min-w-0 break-words">{label}: {value}</span>
                          <span aria-hidden="true" className="text-cyan-700">×</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Honest Empty State (Zero fake listings!) */}
              <EmptyState
                title="Tin đăng chưa khả dụng"
                description="TrọMate đang phát triển Marketplace công khai (Sprint 09 & 11) đồng bộ trực tiếp từ phòng trống thực tế. Bạn có thể lưu và chia sẻ tiêu chí tìm kiếm ngay bây giờ."
                icon={<GridIcon className="w-8 h-8 text-cyan-700" />}
                action={
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <Link to="/" className="btn-secondary">Về trang chủ</Link>
                    <Link to="/login" className="btn-primary">Đăng nhập Chủ trọ / Cư dân</Link>
                  </div>
                }
              />

              {/* Optional Skeleton Layout Blueprint (honestly labeled, never fake data) */}
              {showPreviewLayout && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Khung bố cục thẻ tin đăng ({viewMode === 'grid' ? 'Dạng lưới' : 'Dạng danh sách'} · Chờ API Marketplace)
                  </p>
                  <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5' : 'space-y-4'}>
                    {[1, 2, 3].map((idx) => (
                      <Card key={idx} className={`!p-4 ${viewMode === 'list' ? 'flex flex-col sm:flex-row gap-4' : 'space-y-3'}`}>
                        <Skeleton width={viewMode === 'list' ? 200 : '100%'} height={150} radius={3} />
                        <div className="flex-1 space-y-2.5 py-1">
                          <Skeleton width="75%" height={18} />
                          <Skeleton width="50%" height={14} />
                          <Skeleton width="40%" height={22} />
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Disabled Pagination Shell */}
              <nav aria-label="Phân trang kết quả tìm phòng" className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-500">
                <span>Trang 1 / 1 · 0 tin đăng công khai</span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" disabled>Trang trước</Button>
                  <Button variant="secondary" size="sm" disabled>Trang sau</Button>
                </div>
              </nav>
            </section>
          </div>
        </div>

        {/* Mobile Filter Drawer (Astryx Dialog — mounted only when open) */}
        {mobileFilterOpen && (
          <ModalDialog
            isOpen={mobileFilterOpen}
            onClose={() => setMobileFilterOpen(false)}
            title="Bộ lọc tìm phòng"
            description="Chọn tiêu chí phù hợp rồi nhấn Xem tiêu chí."
          >
            <form key={`mobile-${key}`} onSubmit={applyFilters} className="space-y-4">
              {renderFilterFields('mobile-room-filter')}
            </form>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
