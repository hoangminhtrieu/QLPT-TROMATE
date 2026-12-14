import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import DistrictDiscoverySection from '../components/DistrictDiscoverySection'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import ListingCard from '../components/ListingCard'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import SplitViewMap from '../components/SplitViewMap'
import TrueRentCompareTray from '../components/TrueRentCompareTray'
import { ChevronLeftIcon, ChevronRightIcon, GridIcon, MapPinIcon, SearchIcon } from '../components/Icons'
import Layout from '../components/Layout'
import { useAuth } from '../services/authContext'
import { GeocodePlace, geocodeSearchApi } from '../services/chatApi'
import {
  areaRangeFromPreset,
  fetchHcmcDistrictDiscoveryApi,
  fetchPublicPosts,
  HcmcDistrictStat,
  MarketplacePost,
  priceRangeFromPreset,
  toggleLikeApi,
  toggleSaveApi,
} from '../services/postApi'

const filters = [
  { key: 'q', label: 'Từ khóa', placeholder: 'Ví dụ: gần trường, có gác, ban công' },
  { key: 'region', label: 'Khu vực', placeholder: 'Nhập quận, TP Thủ Đức hoặc phường/xã 2025' },
  { key: 'postType', label: 'Loại bài đăng', options: ['FOR_RENT', 'ROOMMATE', 'REVIEW'] },
  { key: 'price', label: 'Giá thuê / tháng', options: ['Dưới 3 triệu', '3 - 5 triệu', '5 - 8 triệu', 'Trên 8 triệu'] },
  { key: 'area', label: 'Diện tích', options: ['Dưới 20 m²', '20 - 35 m²', '35 - 50 m²', 'Trên 50 m²'] },
  {
    key: 'type',
    label: 'Loại phòng',
    options: ['Phòng đơn', 'Phòng sinh viên', 'Phòng có gác', 'Studio', 'Căn hộ mini', 'Phòng ở ghép'],
  },
  { key: 'roomStatus', label: 'Trạng thái phòng', options: ['AVAILABLE'] },
] as const

const OPTION_LABELS: Record<string, string> = {
  FOR_RENT: 'Cho thuê phòng',
  ROOMMATE: 'Tìm người ở ghép',
  REVIEW: 'Review phòng trọ',
  AVAILABLE: 'Chỉ phòng xác nhận còn trống',
}

const AMENITY_OPTIONS = [
  'Máy lạnh',
  'Wi-Fi',
  'Ban công',
  'Chỗ để xe',
  'Gác lửng',
  'Kệ bếp riêng',
  'Thang máy',
  'Khóa vân tay',
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới cập nhật' },
  { value: 'price_asc', label: 'Giá thấp đến cao' },
  { value: 'price_desc', label: 'Giá cao đến thấp' },
  { value: 'area_desc', label: 'Diện tích lớn nhất' },
  { value: 'distance_asc', label: 'Gần tâm tìm kiếm nhất' },
]

const PAGE_LIMIT = 12

export default function FindRoomsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { key } = useLocation()
  const hero = useRef<HTMLDivElement>(null)
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)

  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'split'>('grid')
  const [mobileMapTab, setMobileMapTab] = useState<'list' | 'map'>('list')
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null)
  const [sortBy, setSortBy] = useState(params.get('sort') || 'newest')
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false)

  // Live HCMC district counts
  const [districts, setDistricts] = useState<HcmcDistrictStat[]>([])

  useEffect(() => {
    let cancelled = false
    fetchHcmcDistrictDiscoveryApi()
      .then((res) => {
        if (!cancelled) setDistricts(res.areas)
      })
      .catch(() => {
        if (!cancelled) setDistricts([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  // US-103, US-104, US-105: Map center autocomplete (debounced), radius & amenities
  const [geoQuery, setGeoQuery] = useState('')
  const [geoSuggestions, setGeoSuggestions] = useState<GeocodePlace[]>([])
  const [geoNotice, setGeoNotice] = useState<string | null>(null)
  const [manualCoordMode, setManualCoordMode] = useState(false)
  const [manualLat, setManualLat] = useState('')
  const [manualLng, setManualLng] = useState('')

  const activeLat = params.get('lat') ? Number(params.get('lat')) : null
  const activeLng = params.get('lng') ? Number(params.get('lng')) : null
  const activeRadius = params.get('radiusKm') ? Number(params.get('radiusKm')) : 5
  const activeCenter =
    activeLat !== null && activeLng !== null && Number.isFinite(activeLat) && Number.isFinite(activeLng)
      ? { lat: activeLat, lng: activeLng }
      : null
  const activeAmenities = (params.get('amenities') || '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean)
  const activeRegion = params.get('region')?.trim() || ''
  const activeVerifiedOnly = params.get('verifiedOnly') === 'true'
  const currentPage = Math.max(1, Number(params.get('page') || 1) || 1)

  useEffect(() => {
    if (geoQuery.trim().length < 2) {
      setGeoSuggestions([])
      setGeoNotice(null)
      return
    }
    const timer = setTimeout(() => {
      void geocodeSearchApi(geoQuery.trim())
        .then((res) => {
          setGeoSuggestions(res.items)
          setGeoNotice(res.fallbackNotice || null)
        })
        .catch(() => {
          setGeoSuggestions([])
          setGeoNotice('Không thể gọi gợi ý địa chỉ — bạn có thể nhập tọa độ thủ công.')
        })
    }, 300)
    return () => clearTimeout(timer)
  }, [geoQuery])

  const [posts, setPosts] = useState<MarketplacePost[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [demoMode, setDemoMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const applied = filters.flatMap((filter) => {
    const value = params.get(filter.key)?.trim()
    if (!value || ('options' in filter && !filter.options.some((option) => option === value))) return []
    return [{ key: filter.key, label: filter.label, value: value.slice(0, 120) }]
  })

  const buildQueryParams = useCallback(() => {
    const q = params.get('q')?.trim() || undefined
    const region = params.get('region')?.trim() || undefined
    const postType = params.get('postType')?.trim() || undefined
    const roomType = params.get('type')?.trim() || undefined
    const roomStatus = params.get('roomStatus')?.trim() || undefined
    const pricePreset = params.get('price')?.trim() || ''
    const areaPreset = params.get('area')?.trim() || ''
    const minPriceParam = params.get('minPrice')?.trim()
    const maxPriceParam = params.get('maxPrice')?.trim()
    const minAreaParam = params.get('minArea')?.trim()
    const maxAreaParam = params.get('maxArea')?.trim()
    const latParam = params.get('lat')?.trim()
    const lngParam = params.get('lng')?.trim()
    const radiusParam = params.get('radiusKm')?.trim()
    const amenitiesParam = params.get('amenities')?.trim()

    const presetPrice = priceRangeFromPreset(pricePreset)
    const presetArea = areaRangeFromPreset(areaPreset)

    return {
      q,
      region,
      type: postType,
      roomType,
      roomStatus,
      minPrice: minPriceParam ? Number(minPriceParam) : presetPrice.minPrice,
      maxPrice: maxPriceParam ? Number(maxPriceParam) : presetPrice.maxPrice,
      minArea: minAreaParam ? Number(minAreaParam) : presetArea.minArea,
      maxArea: maxAreaParam ? Number(maxAreaParam) : presetArea.maxArea,
      lat: latParam ? Number(latParam) : undefined,
      lng: lngParam ? Number(lngParam) : undefined,
      radiusKm: latParam && lngParam ? Number(radiusParam || 5) : undefined,
      amenities: amenitiesParam || undefined,
      verifiedOnly: params.get('verifiedOnly') === 'true' ? 'true' : undefined,
      sort: sortBy,
      page: currentPage,
      limit: PAGE_LIMIT,
    }
  }, [params, sortBy, currentPage])

  useEffect(() => {
    pageHeading.current?.focus({ preventScroll: true })
    hero.current?.scrollIntoView?.({ block: 'start' })
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    fetchPublicPosts(buildQueryParams())
      .then((res) => {
        if (cancelled) return
        setPosts(res.items)
        setTotal(res.total)
        setTotalPages(res.totalPages ?? Math.max(1, Math.ceil(res.total / PAGE_LIMIT)))
        setDemoMode(Boolean(res.demoMode))
      })
      .catch((err: any) => {
        if (cancelled) return
        setError(err?.response?.data?.error?.message || 'Không thể tải danh sách tin đăng lúc này.')
        setPosts([])
        setTotal(0)
        setTotalPages(1)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [buildQueryParams])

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
    const minArea = String(form.get('minArea') ?? '').trim()
    const maxArea = String(form.get('maxArea') ?? '').trim()
    if (minPrice) next.set('minPrice', minPrice)
    if (maxPrice) next.set('maxPrice', maxPrice)
    if (minArea) next.set('minArea', minArea)
    if (maxArea) next.set('maxArea', maxArea)
    if (params.get('lat') && params.get('lng')) {
      next.set('lat', params.get('lat')!)
      next.set('lng', params.get('lng')!)
      next.set('radiusKm', String(form.get('radiusKm') || params.get('radiusKm') || '5'))
    }
    const chosenAms = form
      .getAll('amenities')
      .map((v) => String(v).trim())
      .filter(Boolean)
    if (chosenAms.length > 0) next.set('amenities', chosenAms.join(','))
    if (form.get('verifiedOnly') === 'true') next.set('verifiedOnly', 'true')
    setParams(next)
    setMobileFilterOpen(false)
    resultHeading.current?.focus()
  }

  function selectQuickRegion(regionName: string) {
    const next = new URLSearchParams(params)
    if (!regionName || activeRegion.toLowerCase() === regionName.toLowerCase()) {
      next.delete('region')
    } else {
      next.set('region', regionName)
    }
    next.delete('page')
    setParams(next)
    resultHeading.current?.focus({ preventScroll: true })
  }

  function goToPage(targetPage: number) {
    const bounded = Math.max(1, Math.min(totalPages, targetPage))
    const next = new URLSearchParams(params)
    if (bounded <= 1) next.delete('page')
    else next.set('page', String(bounded))
    setParams(next)
    resultHeading.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  function handleSortChange(nextSort: string) {
    setSortBy(nextSort)
    const next = new URLSearchParams(params)
    next.delete('page')
    if (nextSort === 'newest') next.delete('sort')
    else next.set('sort', nextSort)
    setParams(next)
  }

  function selectGeocodeCenter(place: GeocodePlace) {
    const next = new URLSearchParams(params)
    next.set('lat', String(place.lat))
    next.set('lng', String(place.lng))
    if (!next.get('radiusKm')) next.set('radiusKm', '5')
    next.delete('page')
    setParams(next)
    setGeoQuery(place.label)
    setGeoSuggestions([])
    setViewMode('split')
  }

  function applyManualCenter() {
    const la = Number(manualLat)
    const ln = Number(manualLng)
    if (!Number.isFinite(la) || !Number.isFinite(ln)) return
    const next = new URLSearchParams(params)
    next.set('lat', String(la))
    next.set('lng', String(ln))
    if (!next.get('radiusKm')) next.set('radiusKm', '5')
    next.delete('page')
    setParams(next)
    setManualCoordMode(false)
    setViewMode('split')
  }

  function clearCenter() {
    const next = new URLSearchParams(params)
    next.delete('lat')
    next.delete('lng')
    next.delete('radiusKm')
    next.delete('page')
    setParams(next)
    setGeoQuery('')
  }

  function removeFilter(name: string) {
    const next = new URLSearchParams(params)
    next.delete(name)
    next.delete('page')
    setParams(next)
    resultHeading.current?.focus()
  }

  function resetAllFilters() {
    setParams({})
    setSortBy('newest')
    setMobileFilterOpen(false)
    resultHeading.current?.focus()
  }

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }
    const pages = new Set<number>([1, totalPages, currentPage, currentPage - 1, currentPage + 1])
    return Array.from(pages)
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b)
  }, [totalPages, currentPage])

  const hasDemoItems = useMemo(() => posts.some((p) => p.isDemo), [posts])

  const renderFilterFields = (idPrefix: string) => (
    <>
      {filters.map((filter) => {
        const current = applied.find((item) => item.key === filter.key)?.value ?? ''
        return (
          <div key={filter.key} className="form-group">
            <label htmlFor={`${idPrefix}-${filter.key}`} className="label">
              {filter.label}
            </label>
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
                    {OPTION_LABELS[option] || option}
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
          <label htmlFor={`${idPrefix}-minPrice`} className="label">
            Giá từ (đ)
          </label>
          <input
            id={`${idPrefix}-minPrice`}
            name="minPrice"
            type="number"
            min={0}
            step={100000}
            defaultValue={params.get('minPrice') ?? ''}
            placeholder="1000000"
            className="input-field min-h-10 bg-slate-50 focus:bg-white text-xs"
          />
        </div>
        <div className="form-group">
          <label htmlFor={`${idPrefix}-maxPrice`} className="label">
            Đến (đ)
          </label>
          <input
            id={`${idPrefix}-maxPrice`}
            name="maxPrice"
            type="number"
            min={0}
            step={100000}
            defaultValue={params.get('maxPrice') ?? ''}
            placeholder="12000000"
            className="input-field min-h-10 bg-slate-50 focus:bg-white text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="form-group">
          <label htmlFor={`${idPrefix}-minArea`} className="label">
            DT từ (m²)
          </label>
          <input
            id={`${idPrefix}-minArea`}
            name="minArea"
            type="number"
            min={0}
            step={1}
            defaultValue={params.get('minArea') ?? ''}
            placeholder="12"
            className="input-field min-h-10 bg-slate-50 focus:bg-white text-xs"
          />
        </div>
        <div className="form-group">
          <label htmlFor={`${idPrefix}-maxArea`} className="label">
            Đến (m²)
          </label>
          <input
            id={`${idPrefix}-maxArea`}
            name="maxArea"
            type="number"
            min={0}
            step={1}
            defaultValue={params.get('maxArea') ?? ''}
            placeholder="55"
            className="input-field min-h-10 bg-slate-50 focus:bg-white text-xs"
          />
        </div>
      </div>

      {/* US-103, US-104: Search center autocomplete + radius + manual fallback */}
      <div className="form-group border-t border-slate-100 pt-3">
        <label htmlFor={`${idPrefix}-geo`} className="label">
          Tìm quanh địa điểm (bản đồ)
        </label>
        <input
          id={`${idPrefix}-geo`}
          type="text"
          value={geoQuery}
          onChange={(e) => setGeoQuery(e.target.value)}
          placeholder="Nhập quận, TP Thủ Đức, trường học..."
          className="input-field min-h-10 bg-slate-50 focus:bg-white text-xs"
        />
        {geoSuggestions.length > 0 && (
          <ul className="mt-1 rounded-xl border border-slate-200 bg-white shadow-md divide-y divide-slate-100 max-h-40 overflow-y-auto">
            {geoSuggestions.map((g) => (
              <li key={`${g.lat}-${g.lng}-${g.label}`}>
                <button
                  type="button"
                  onClick={() => selectGeocodeCenter(g)}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-cyan-50"
                >
                  {g.label}
                </button>
              </li>
            ))}
          </ul>
        )}
        {geoNotice && <p className="text-[11px] text-amber-700 mt-1">{geoNotice}</p>}
        <div className="flex items-center justify-between mt-1.5">
          <button
            type="button"
            onClick={() => setManualCoordMode((v) => !v)}
            className="text-[11px] font-semibold text-cyan-700 hover:underline"
          >
            {manualCoordMode ? 'Ẩn nhập tọa độ' : 'Nhập tọa độ thủ công'}
          </button>
          {activeCenter && (
            <button
              type="button"
              onClick={clearCenter}
              className="text-[11px] font-semibold text-rose-600 hover:underline"
            >
              Xóa tâm bản đồ
            </button>
          )}
        </div>
        {manualCoordMode && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <input
              type="number"
              step="any"
              placeholder="Lat (10.734)"
              value={manualLat}
              onChange={(e) => setManualLat(e.target.value)}
              className="input-field text-xs"
            />
            <input
              type="number"
              step="any"
              placeholder="Lng (106.721)"
              value={manualLng}
              onChange={(e) => setManualLng(e.target.value)}
              className="input-field text-xs"
            />
            <Button type="button" size="sm" variant="secondary" onClick={applyManualCenter} className="col-span-2">
              Đặt tâm tìm kiếm
            </Button>
          </div>
        )}
        {activeCenter && (
          <div className="mt-2">
            <label htmlFor={`${idPrefix}-radius`} className="label">
              Bán kính tìm kiếm
            </label>
            <select
              id={`${idPrefix}-radius`}
              name="radiusKm"
              defaultValue={String(activeRadius)}
              className="input-field min-h-10 bg-slate-50 text-xs"
            >
              <option value="2">Trong vòng 2 km</option>
              <option value="5">Trong vòng 5 km</option>
              <option value="10">Trong vòng 10 km</option>
              <option value="20">Trong vòng 20 km</option>
            </select>
          </div>
        )}
      </div>

      {/* US-105: Amenities combined filter */}
      <div className="form-group border-t border-slate-100 pt-3">
        <span className="label">Tiện ích</span>
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          {AMENITY_OPTIONS.map((am) => (
            <label key={am} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                name="amenities"
                value={am}
                defaultChecked={activeAmenities.includes(am)}
                className="rounded border-slate-300 text-cyan-600"
              />
              <span>{am}</span>
            </label>
          ))}
        </div>
      </div>

      {/* US-134: Verified Trust Passport filter */}
      <div className="form-group border-t border-slate-100 pt-3">
        <label className="inline-flex items-start gap-2 text-xs font-semibold text-[#0F2942] bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5 cursor-pointer">
          <input
            type="checkbox"
            name="verifiedOnly"
            value="true"
            defaultChecked={activeVerifiedOnly}
            className="mt-0.5 rounded border-emerald-400 text-emerald-700"
          />
          <span>Chỉ hiện tin đã có bằng chứng xác minh (Trust Passport)</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" className="min-h-11 flex-1">
          Áp dụng bộ lọc
        </Button>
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
          <div className="relative page-container py-9 sm:py-11">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300 mb-3">
              <Link to="/" className="hover:text-white transition-colors">
                Trang chủ
              </Link>
              <ChevronRightIcon className="w-3.5 h-3.5" />
              <span className={activeRegion ? 'text-slate-200' : 'text-cyan-300 font-medium'}>Tìm phòng trọ</span>
              {activeRegion && (
                <>
                  <ChevronRightIcon className="w-3.5 h-3.5" />
                  <span className="text-cyan-300 font-semibold">{activeRegion}</span>
                </>
              )}
            </nav>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge label="Marketplace TP.HCM" variant="cyan" />
                  <span className="text-xs text-slate-300">
                    Hỗ trợ tra cứu cả quận/huyện cũ, TP Thủ Đức và phường/xã hành chính 2025–2026
                  </span>
                </div>
                <h1
                  ref={pageHeading}
                  tabIndex={-1}
                  className="text-2xl sm:text-4xl font-bold text-white tracking-tight outline-none"
                >
                  {activeRegion ? `Tìm phòng trọ tại ${activeRegion}` : 'Tìm phòng trọ & cộng đồng TrọMate'}
                </h1>
                <p className="text-sm sm:text-base text-slate-200 mt-1.5 max-w-2xl">
                  Khám phá phòng cho thuê minh bạch chi phí TrueRent, tìm người ở ghép và đánh giá thực tế. Chỉ hiển thị tin đã xuất bản và phòng đang còn trống.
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

            {/* Quick HCMC District Filter Strip */}
            {districts.length > 0 && (
              <div className="mt-6 pt-4 border-t border-white/15">
                <div className="flex lg:flex-wrap items-center gap-2 overflow-x-auto lg:overflow-visible pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button
                    type="button"
                    onClick={() => selectQuickRegion('')}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                      !activeRegion
                        ? 'bg-cyan-400 text-[#091A2B] border-cyan-300'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                    }`}
                  >
                    Tất cả TP.HCM
                  </button>
                  {districts.map((area) => {
                    const selected = activeRegion.toLowerCase() === area.name.toLowerCase()
                    return (
                      <button
                        key={area.code}
                        type="button"
                        onClick={() => selectQuickRegion(area.name)}
                        className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                          selected
                            ? 'bg-cyan-400 text-[#091A2B] border-cyan-300'
                            : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                        }`}
                      >
                        <span>{area.shortLabel}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                            selected ? 'bg-[#091A2B]/15 text-[#091A2B]' : 'bg-white/15 text-cyan-200'
                          }`}
                        >
                          {area.count}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Workspace */}
        <div className="page-container pt-8 space-y-10">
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
            <section className="lg:col-span-9 space-y-5 min-w-0">
              {/* Demo Mode Transparency Banner */}
              {demoMode && hasDemoItems && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                    <span className="shrink-0">
                      <Badge label="DEMO" variant="warning" />
                    </span>
                    <span>
                      Các tin gắn nhãn <strong>DEMO</strong> là dữ liệu mẫu minh họa toàn TP.HCM (tự động ẩn trên môi trường production).
                    </span>
                  </div>
                  <span className="font-semibold text-amber-800 shrink-0">
                    Trang {currentPage}/{totalPages}
                  </span>
                </div>
              )}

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
                    {loading
                      ? 'Đang tải tin đăng...'
                      : `${total} tin đăng công khai${activeRegion ? ` tại ${activeRegion}` : ''}`}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="sr-only" htmlFor="sort-posts">
                    Sắp xếp
                  </label>
                  <select
                    id="sort-posts"
                    value={sortBy}
                    onChange={(e) => handleSortChange(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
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
                      Danh sách
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('split')}
                      aria-label="Bản đồ Split-View"
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        viewMode === 'split'
                          ? 'bg-white text-[#0F2942] shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <MapPinIcon className="w-3.5 h-3.5" />
                      <span>Bản đồ</span>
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
                        <span>
                          {item.label}: {OPTION_LABELS[item.value] || item.value}
                        </span>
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
                  {viewMode === 'split' ? (
                    <div className="space-y-4">
                      {/* US-101 AC: Mobile uses tab/list toggle for Split-View */}
                      <div className="flex lg:hidden gap-2">
                        <Button
                          size="sm"
                          variant={mobileMapTab === 'list' ? 'primary' : 'secondary'}
                          onClick={() => setMobileMapTab('list')}
                          className="flex-1"
                        >
                          Danh sách ({posts.length})
                        </Button>
                        <Button
                          size="sm"
                          variant={mobileMapTab === 'map' ? 'primary' : 'secondary'}
                          onClick={() => setMobileMapTab('map')}
                          className="flex-1"
                        >
                          Bản đồ giá
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <div className={`lg:col-span-6 space-y-4 ${mobileMapTab === 'map' ? 'hidden lg:block' : ''}`}>
                          {posts.map((post) => (
                            <ListingCard
                              key={post.id}
                              post={post}
                              layout="list"
                              selected={post.id === selectedPostId}
                              onSelect={setSelectedPostId}
                              onToggleLike={handleToggleLike}
                              onToggleSave={handleToggleSave}
                            />
                          ))}
                        </div>
                        <div
                          className={`lg:col-span-6 lg:sticky top-20 ${mobileMapTab === 'list' ? 'hidden lg:block' : ''}`}
                        >
                          <SplitViewMap
                            posts={posts}
                            selectedPostId={selectedPostId}
                            onSelectPost={setSelectedPostId}
                            center={activeCenter}
                            radiusKm={activeCenter ? activeRadius : null}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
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
                          selected={post.id === selectedPostId}
                          onSelect={setSelectedPostId}
                          onToggleLike={handleToggleLike}
                          onToggleSave={handleToggleSave}
                        />
                      ))}
                    </div>
                  )}

                  {/* Numbered Pagination Bar */}
                  {totalPages > 1 && (
                    <nav
                      aria-label="Phân trang danh sách phòng"
                      className="pt-4 flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/90 px-4 py-3 shadow-sm"
                    >
                      <span className="text-xs font-medium text-slate-600">
                        Trang <strong className="text-slate-900">{currentPage}</strong> / {totalPages} ({total} tin)
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={currentPage <= 1}
                          onClick={() => goToPage(currentPage - 1)}
                          aria-label="Trang trước"
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
                        >
                          <ChevronLeftIcon className="w-3.5 h-3.5" />
                          <span>Trước</span>
                        </button>

                        {pageNumbers.map((pageNum, idx) => {
                          const prevPage = idx > 0 ? pageNumbers[idx - 1] : null
                          const showGap = prevPage !== null && pageNum - prevPage > 1
                          return (
                            <span key={pageNum} className="inline-flex items-center gap-1.5">
                              {showGap && <span className="text-xs text-slate-400 px-1">…</span>}
                              <button
                                type="button"
                                onClick={() => goToPage(pageNum)}
                                aria-current={pageNum === currentPage ? 'page' : undefined}
                                className={`min-w-8 h-8 rounded-xl px-2.5 text-xs font-bold border transition-colors ${
                                  pageNum === currentPage
                                    ? 'bg-[#0F2942] text-white border-[#0F2942]'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-cyan-300'
                                }`}
                              >
                                {pageNum}
                              </button>
                            </span>
                          )
                        })}

                        <button
                          type="button"
                          disabled={currentPage >= totalPages}
                          onClick={() => goToPage(currentPage + 1)}
                          aria-label="Trang tiếp theo"
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
                        >
                          <span>Sau</span>
                          <ChevronRightIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </nav>
                  )}
                </>
              )}
            </section>
          </div>

          {/* Comprehensive HCMC District & 2025–2026 Ward Discovery Directory */}
          <DistrictDiscoverySection activeRegion={activeRegion || undefined} compact />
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
      <TrueRentCompareTray />
    </Layout>
  )
}
