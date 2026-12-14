import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ListingCard from '../components/ListingCard'
import DistrictDiscoverySection from '../components/DistrictDiscoverySection'
import Skeleton from '../components/Skeleton'
import TrueRentCompareTray from '../components/TrueRentCompareTray'
import {
  estimatePostTrueRentApi,
  fetchPublicPosts,
  MarketplacePost,
  toggleLikeApi,
  toggleSaveApi,
  TrueRentEstimateData,
} from '../services/postApi'
import {
  BoltIcon,
  BuildingIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  FileTextIcon,
  GridIcon,
  HomeIcon,
  KeyIcon,
  MapPinIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '../components/Icons'
import { useAuth } from '../services/authContext'

const ROOM_CATEGORIES = [
  {
    id: 'phong-don',
    title: 'Phòng đơn',
    subtitle: 'Tối ưu ngân sách sinh viên & người đi làm',
    desc: 'Không gian gọn gàng, điện nước chốt công tơ riêng theo từng kỳ.',
    image: '/images/room-student.jpg',
    imagePos: 'object-center',
    icon: HomeIcon,
  },
  {
    id: 'studio',
    title: 'Studio',
    subtitle: 'Khép kín hiện đại, ngập ánh sáng tự nhiên',
    desc: 'Thiết kế mở gồm giường, bếp nhỏ và khu vệ sinh riêng biệt.',
    image: '/images/room-studio.jpg',
    imagePos: 'object-center',
    icon: KeyIcon,
  },
  {
    id: 'can-ho-mini',
    title: 'Căn hộ mini',
    subtitle: 'Rộng rãi, tách biệt tiếp khách & nghỉ ngơi',
    desc: 'Phù hợp cặp đôi hoặc nhóm bạn cần không gian sống tiện nghi.',
    image: '/images/cat-mini-apt.jpg',
    imagePos: 'object-right',
    icon: BuildingIcon,
  },
  {
    id: 'phong-o-ghep',
    title: 'Phòng ở ghép',
    subtitle: 'Chia sẻ chi phí minh bạch theo đầu người',
    desc: 'Hợp đồng ghi nhận đầy đủ người ở cùng và phân bổ chi phí rõ ràng.',
    image: '/images/room-shared.jpg',
    imagePos: 'object-center',
    icon: UsersIcon,
  },
]

const FEATURED_DISTRICTS = [
  {
    name: 'Quận 7',
    highlight: 'Phú Mỹ Hưng · Đại học Tôn Đức Thắng · RMIT',
    image: '/images/district-hcm.jpg',
    span: 'lg:col-span-6 lg:row-span-2 min-h-[280px] lg:min-h-[380px]',
  },
  {
    name: 'Bình Thạnh',
    highlight: 'Kết nối nhanh Quận 1 · Gần HUTECH, Ngoại Thương',
    image: '/images/hero-proptech.jpg',
    span: 'lg:col-span-6 min-h-[180px]',
  },
  {
    name: 'TP Thủ Đức',
    highlight: 'Quận 2, Quận 9, Thủ Đức cũ · Khu Công nghệ cao · Làng ĐHQG',
    image: '/images/room-loft.jpg',
    span: 'lg:col-span-3 min-h-[180px]',
  },
  {
    name: 'Quận 3 & Tân Bình',
    highlight: 'Khu dân cư trung tâm · Gần sân bay & văn phòng',
    image: '/images/room-studio.jpg',
    span: 'lg:col-span-3 min-h-[180px]',
  },
]

const RENTAL_JOURNEY = [
  {
    step: '01',
    title: 'Chọn tiêu chí & khu vực',
    desc: 'Lọc theo quận, khoảng giá thuê, diện tích và loại hình phòng phù hợp nhu cầu.',
    status: 'Bộ lọc sẵn sàng',
    tone: 'info' as const,
  },
  {
    step: '02',
    title: 'Ước tính chi phí TrueRent',
    desc: 'Đối chiếu trước tiền phòng, điện, nước và phí dịch vụ để tránh phát sinh ẩn.',
    status: 'Minh bạch chi phí',
    tone: 'cyan' as const,
  },
  {
    step: '03',
    title: 'Ký hợp đồng & bàn giao',
    desc: 'Lưu điều khoản giá thuê, tiền cọc, danh sách người ở cùng và biên bản tài sản.',
    status: 'Đã hoạt động',
    tone: 'success' as const,
  },
  {
    step: '04',
    title: 'Theo dõi điện nước & hóa đơn',
    desc: 'Xem chỉ số cũ→mới, công thức tính và hóa đơn phát hành bất biến hàng tháng.',
    status: 'Đã hoạt động',
    tone: 'success' as const,
  },
]

const LANDLORD_LIVE_MODULES = [
  { icon: BuildingIcon, name: 'Khu trọ & Cấu hình', detail: 'Đơn giá điện/nước theo ngày, ngân hàng, CTV' },
  { icon: KeyIcon, name: 'Phòng & Tài sản', detail: 'Sơ đồ trạng thái, ảnh phòng & biên bản bàn giao' },
  { icon: FileTextIcon, name: 'Hợp đồng & Cư dân', detail: 'Kích hoạt, gia hạn, đặt cọc & quyền riêng tư' },
  { icon: BoltIcon, name: 'Điện nước & Chỉ số', detail: 'Tự nạp kỳ trước, reset có bằng chứng, cảnh báo' },
  { icon: ReceiptIcon, name: 'Hóa đơn & Công nợ', detail: 'Tính tiền tròn đồng nhất quán, khóa số liệu khi phát hành, chia sẻ liên kết' },
  { icon: CheckCircleIcon, name: 'Thanh toán VietQR', detail: 'Tạo mã QR theo hóa đơn, ghi nhận chuyển khoản & đối soát công nợ' },
]

export default function HomePage() {
  const { user } = useAuth()
  const pageLocation = useLocation()
  const navigate = useNavigate()
  const heroSection = useRef<HTMLElement>(null)
  const marketplaceHeading = useRef<HTMLHeadingElement>(null)

  const [location, setLocation] = useState('')
  const [priceRange, setPriceRange] = useState('')
  const [roomType, setRoomType] = useState('')

  // Interactive TrueRent illustrative calculator (clearly labeled as illustrative vs live listing mode)
  const [estRent, setEstRent] = useState(3500000)
  const [estDeposit, setEstDeposit] = useState(3500000)
  const [estKwh, setEstKwh] = useState(80)
  const [estWaterM3, setEstWaterM3] = useState(6)
  const [estService, setEstService] = useState(150000)
  const [selectedLivePostId, setSelectedLivePostId] = useState<string>('')
  const [liveEstimate, setLiveEstimate] = useState<TrueRentEstimateData | null>(null)
  const [liveEstimating, setLiveEstimating] = useState(false)

  const estElectricCost = estKwh * 3500
  const estWaterCost = estWaterM3 * 15000
  const estTotal = estRent + estElectricCost + estWaterCost + estService
  const estFirstMonthTotal = estTotal + estDeposit

  const searchParams = new URLSearchParams(pageLocation.search)
  const criteria = [searchParams.get('q'), searchParams.get('price'), searchParams.get('type')].filter(Boolean)

  useEffect(() => {
    if (pageLocation.hash === '#featured-rooms') {
      marketplaceHeading.current?.focus()
      marketplaceHeading.current?.scrollIntoView?.({ block: 'start' })
    } else if (!pageLocation.hash) {
      heroSection.current?.scrollIntoView?.({ block: 'start' })
    }
  }, [pageLocation])

  const [featuredPosts, setFeaturedPosts] = useState<MarketplacePost[]>([])
  const [totalPublicPosts, setTotalPublicPosts] = useState(0)
  const [demoMode, setDemoMode] = useState(false)
  const [loadingPosts, setLoadingPosts] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchPublicPosts({ type: 'FOR_RENT', limit: 9 })
      .then((res) => {
        if (!cancelled) {
          setFeaturedPosts(res.items)
          setTotalPublicPosts(res.total)
          setDemoMode(Boolean(res.demoMode))
        }
      })
      .catch(() => {
        if (!cancelled) setFeaturedPosts([])
      })
      .finally(() => {
        if (!cancelled) setLoadingPosts(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleHomeToggleLike(postId: number) {
    if (!user) return navigate('/login')
    try {
      const res = await toggleLikeApi(postId)
      setFeaturedPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isLiked: res.liked, likesCount: res.likesCount } : p))
      )
    } catch {
      // ignore
    }
  }

  async function handleHomeToggleSave(postId: number) {
    if (!user) return navigate('/login')
    try {
      const res = await toggleSaveApi(postId)
      setFeaturedPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isSaved: res.saved, savesCount: res.savesCount } : p))
      )
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    const pid = Number(selectedLivePostId)
    if (!Number.isInteger(pid) || pid <= 0) {
      setLiveEstimate(null)
      return
    }
    let cancelled = false
    setLiveEstimating(true)
    estimatePostTrueRentApi(pid, {
      electricKwh: estKwh,
      waterM3: estWaterM3,
      occupants: 1,
    })
      .then((res) => {
        if (!cancelled) setLiveEstimate(res)
      })
      .catch(() => {
        if (!cancelled) setLiveEstimate(null)
      })
      .finally(() => {
        if (!cancelled) setLiveEstimating(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedLivePostId, estKwh, estWaterM3])

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (location.trim()) params.set('region', location.trim())
    if (priceRange) params.set('price', priceRange)
    if (roomType) params.set('type', roomType)
    navigate({ pathname: '/tim-phong', search: params.toString() })
  }

  const landlordTarget = user?.roles?.includes('LANDLORD') ? '/houses' : user ? '/dashboard' : '/login'

  return (
    <Layout role="guest" showSidebar={false}>
      {/* 1. FULL-BLEED EDITORIAL ARCHITECTURAL HERO */}
      <section ref={heroSection} className="relative scroll-mt-16 min-h-[580px] lg:min-h-[640px] flex items-center overflow-hidden bg-[#0F2942]">
        <img
          src="/images/hero-proptech.jpg"
          alt="Khu căn hộ dịch vụ và nhà trọ hiện đại tràn ngập ánh sáng tự nhiên"
          className="absolute inset-0 w-full h-full object-cover object-center"
          loading="eager"
          onError={(e) => {
            e.currentTarget.src = '/images/hero-residence.jpg'
          }}
        />
        {/* Balanced directional scrim: keeps photography bright & vibrant while ensuring crisp headline contrast */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#091A2B]/85 via-[#0F2942]/55 to-[#091A2B]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#091A2B]/70 via-transparent to-[#091A2B]/20" />

        <div className="relative page-container w-full py-16 sm:py-20 lg:py-24">
          <div className="max-w-2xl space-y-5 mb-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              <span>TrọMate · Nền tảng PropTech All-in-One</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight text-white leading-[1.08] drop-shadow-sm">
              Tìm trọ phù hợp.
              <span className="block text-cyan-300 mt-1">An tâm mỗi ngày.</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-100 leading-relaxed max-w-xl drop-shadow-sm">
              Kết nối trải nghiệm tìm phòng minh bạch chi phí TrueRent cùng hệ thống quản trị khu trọ, hợp đồng, điện nước và hóa đơn chuẩn mực.
            </p>

            {/* Quick Category Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium text-slate-200 mr-1">Phổ biến:</span>
              {['Phòng đơn', 'Phòng sinh viên', 'Phòng có gác', 'Studio', 'Căn hộ mini', 'Phòng ở ghép'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRoomType(preset)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md transition-all border ${
                    roomType === preset
                      ? 'bg-cyan-400 text-[#091A2B] border-cyan-300'
                      : 'bg-white/15 text-white border-white/25 hover:bg-white/25'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Elevated Floating Search Panel */}
          <form
            onSubmit={handleHeroSearch}
            aria-label="Xem tiêu chí tìm phòng"
            aria-describedby="hero-search-note"
            className="bg-white/95 backdrop-blur-xl rounded-2xl p-4 sm:p-5 shadow-[0_24px_60px_-15px_rgba(9,26,43,0.45)] border border-white/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 text-slate-900"
          >
            <div className="lg:col-span-4">
              <label htmlFor="hero-location" className="label">Địa điểm</label>
              <div className="relative">
                <MapPinIcon className="w-4 h-4 text-cyan-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="hero-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Quận, phường, gần trường học..."
                  maxLength={120}
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="hero-price" className="label">Giá thuê / tháng</label>
              <select
                id="hero-price"
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value)}
                className="input-field"
              >
                <option value="">Tất cả mức giá</option>
                <option value="Dưới 3 triệu">Dưới 3 triệu</option>
                <option value="3 - 5 triệu">3 - 5 triệu</option>
                <option value="5 - 8 triệu">5 - 8 triệu</option>
                <option value="Trên 8 triệu">Trên 8 triệu</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="hero-type" className="label">Loại phòng</label>
              <select
                id="hero-type"
                value={roomType}
                onChange={(e) => setRoomType(e.target.value)}
                className="input-field"
              >
                <option value="">Tất cả loại phòng</option>
                <option value="Phòng đơn">Phòng đơn</option>
                <option value="Phòng sinh viên">Phòng sinh viên</option>
                <option value="Phòng có gác">Phòng có gác</option>
                <option value="Studio">Studio</option>
                <option value="Căn hộ mini">Căn hộ mini</option>
                <option value="Phòng ở ghép">Phòng ở ghép</option>
              </select>
            </div>

            <div className="lg:col-span-2 flex items-end">
              <Button type="submit" size="lg" className="w-full h-[42px]">
                <span className="inline-flex items-center gap-2">
                  <SearchIcon className="w-4 h-4" />
                  <span>Xem tiêu chí</span>
                </span>
              </Button>
            </div>

            <div id="hero-search-note" className="sm:col-span-2 lg:col-span-12 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs text-slate-500">
              <span>Hỗ trợ lọc theo khu vực, bán kính trên bản đồ, khoảng giá thuê và tiện ích thực tế tại trang Tìm phòng.</span>
              <Link to="/tim-phong" className="font-semibold text-cyan-700 hover:text-cyan-800 inline-flex items-center gap-1">
                <span>Mở bộ lọc đầy đủ</span>
                <ChevronRightIcon className="w-3.5 h-3.5" />
              </Link>
            </div>
          </form>
        </div>
      </section>

      {/* 2. KHÁM PHÁ THEO LOẠI HÌNH PHÒNG (Photo-rich 4-column visual grid) */}
      <section id="discovery" className="scroll-mt-16 py-16 sm:py-20 bg-white border-b border-slate-200/80">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 mb-2">
                Không gian sống phù hợp nhu cầu
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Khám phá theo loại hình phòng
              </h2>
              <p className="text-slate-600 text-sm sm:text-base mt-2">
                Phân loại trực quan giúp người thuê chọn nhanh mô hình chỗ ở đúng ngân sách và thói quen sinh hoạt.
              </p>
            </div>
            <Link
              to="/tim-phong"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2942] hover:text-cyan-700 transition-colors"
            >
              <span>Xem tất cả bộ lọc</span>
              <ChevronRightIcon className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {ROOM_CATEGORIES.map((cat) => {
              const Icon = cat.icon
              return (
                <Link
                  key={cat.id}
                  id={cat.id}
                  to={`/tim-phong?type=${encodeURIComponent(cat.title)}`}
                  className="group scroll-mt-20 rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl hover:border-cyan-200 transition-all duration-300 flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                    <img
                      src={cat.image}
                      alt={cat.title}
                      loading="lazy"
                      className={`w-full h-full object-cover ${cat.imagePos} group-hover:scale-105 transition-transform duration-500`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#091A2B]/65 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3">
                      <Badge label="Marketplace · Live" variant="success" />
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="text-lg font-bold tracking-tight">{cat.title}</span>
                      <span className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center group-hover:bg-cyan-400 group-hover:text-[#091A2B] transition-colors">
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <p className="text-xs font-semibold text-cyan-800">{cat.subtitle}</p>
                      <p className="text-xs text-slate-600 leading-relaxed mt-1">{cat.desc}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2942] group-hover:text-cyan-700 pt-1">
                      <span>Lọc loại phòng này</span>
                      <ChevronRightIcon className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* 3. KHÁM PHÁ KHU VỰC (NextCore-inspired Editorial Bento Grid) */}
      <section id="areas" className="scroll-mt-16 py-16 sm:py-20 bg-[#F8FAFC] border-b border-slate-200/80">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 mb-2">
                Điểm đến nổi bật
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Khám phá khu vực trọng điểm
              </h2>
              <p className="text-slate-600 text-sm sm:text-base mt-2">
                Chọn nhanh khu vực gần trường đại học, khu văn phòng hoặc trục giao thông chính để thiết lập bộ lọc tìm phòng.
              </p>
            </div>
            <Badge label="Tìm trực quan trên bản đồ" variant="cyan" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
            {FEATURED_DISTRICTS.map((area) => (
              <Link
                key={area.name}
                to={`/tim-phong?region=${encodeURIComponent(area.name)}`}
                className={`group relative rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 ${area.span}`}
              >
                <img
                  src={area.image}
                  alt={`Khu vực ${area.name}`}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#091A2B]/85 via-[#091A2B]/30 to-transparent" />
                <div className="relative h-full p-6 flex flex-col justify-between text-white">
                  <div className="flex justify-end">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3 py-1 text-[11px] font-semibold">
                      <MapPinIcon className="w-3.5 h-3.5 text-cyan-300" />
                      <span>TP.HCM</span>
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{area.name}</h3>
                    <p className="text-xs sm:text-sm text-slate-200 mt-1">{area.highlight}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-10 pt-8 border-t border-slate-200/80">
            <DistrictDiscoverySection />
          </div>
        </div>
      </section>

      {/* 4. MARKETPLACE — LIVE PUBLISHED LISTINGS (Zero fake data) */}
      <section id="featured-rooms" aria-labelledby="marketplace-heading" className="scroll-mt-16 py-14 bg-white border-b border-slate-200/80">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 mb-1">
                Marketplace · Dữ liệu thực
              </p>
              <h2 id="marketplace-heading" ref={marketplaceHeading} tabIndex={-1} className="scroll-mt-24 text-2xl sm:text-3xl font-bold text-slate-900">
                Tin phòng trọ mới đăng
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {demoMode && featuredPosts.some((p) => p.isDemo) && (
                <Badge label={`DEMO MODE · ${totalPublicPosts} tin`} variant="warning" />
              )}
              <Badge label="Đang hoạt động" variant="success" />
              <Link
                to="/tim-phong"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2942] hover:text-cyan-700"
              >
                <span>Xem tất cả{totalPublicPosts > 0 ? ` (${totalPublicPosts})` : ''}</span>
                <ChevronRightIcon className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {criteria.length > 0 && (
            <div role="status" className="mb-5 rounded-xl bg-cyan-50 border border-cyan-200 px-4 py-3 text-sm font-semibold text-cyan-900">
              Tiêu chí đã nhập · {criteria.join(' · ')}
            </div>
          )}

          {loadingPosts ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <Skeleton className="h-44 w-full rounded-xl" />
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : featuredPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredPosts.map((post) => (
                <ListingCard
                  key={post.id}
                  post={post}
                  onToggleLike={handleHomeToggleLike}
                  onToggleSave={handleHomeToggleSave}
                />
              ))}
            </div>
          ) : (
            <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 !p-6 bg-gradient-to-r from-slate-50 to-cyan-50/40" role="status">
              <div className="flex items-start gap-4 min-w-0">
                <div className="rounded-2xl bg-[#0F2942] p-3.5 text-cyan-300 flex-shrink-0">
                  <BuildingIcon aria-hidden="true" className="h-6 w-6" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h3 className="text-base font-bold text-slate-900">Chưa có tin đăng công khai nào</h3>
                  <p className="text-sm text-slate-600">
                    Marketplace đã kết nối dữ liệu thực từ hệ thống. Tin phòng sẽ tự động hiển thị tại đây ngay khi chủ trọ hoặc CTV xuất bản (TrọMate không hiển thị tin giả).
                  </p>
                </div>
              </div>
              <div className="flex-shrink-0 flex flex-wrap gap-2">
                <Link
                  to="/tim-phong"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2942] hover:bg-[#153A5B] text-white text-sm font-semibold transition-colors"
                >
                  <span>Mở bộ lọc tìm phòng</span>
                  <ChevronRightIcon className="w-4 h-4" />
                </Link>
              </div>
            </Card>
          )}
        </div>
      </section>

      {/* 5. QUY TRÌNH THUÊ TRỌ 4 BƯỚC */}
      <section id="journey" className="scroll-mt-16 py-16 sm:py-20 bg-[#F8FAFC] border-b border-slate-200/80">
        <div className="page-container">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 mb-2">
              Hành trình khép kín
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Quy trình thuê và ở trọ minh bạch cùng TrọMate
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2">
              Từ lúc tìm kiếm phòng trống đến khi nhận hóa đơn điện nước hàng tháng, mọi bước đều chuẩn hóa dữ liệu.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {RENTAL_JOURNEY.map((item) => (
              <Card key={item.step} hover className="relative flex flex-col justify-between !p-6">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl font-extrabold text-cyan-600/30 tracking-tight">{item.step}</span>
                    <Badge label={item.status} variant={item.tone} />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 6. TRỌMATE TRUE RENT — Interactive Illustrative Estimator + Real Billing Explanation */}
      <section id="truerent" className="scroll-mt-16 py-16 sm:py-20 bg-white border-b border-slate-200/80">
        <div className="page-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <Badge label="TrọMate TrueRent · Công cụ ước tính minh họa" variant="cyan" />
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                Minh bạch tổng chi phí thuê thực tế mỗi tháng
              </h2>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                Không chỉ xem giá phòng niêm yết. Trên TrọMate, hệ thống điện nước & hóa đơn tự động tổng hợp tiền thuê theo hợp đồng, điện, nước và phí dịch vụ minh bạch đến từng đồng.
              </p>
              <div className="space-y-3 pt-1">
                {[
                  { icon: HomeIcon, title: 'Tiền phòng theo hợp đồng', desc: 'Lấy trực tiếp từ điều khoản hợp đồng hiệu lực, không bị đổi khi chủ trọ thay đổi giá phòng trống.' },
                  { icon: BoltIcon, title: 'Điện nước chốt chỉ số minh bạch', desc: 'Khách thuê xem trực tiếp chỉ số cũ → mới, đơn giá hiệu lực và công thức tính.' },
                  { icon: ReceiptIcon, title: 'Hóa đơn khóa số liệu khi phát hành', desc: 'Đóng băng dữ liệu ngay khi phát hành; mọi điều chỉnh đều qua hủy có lý do và lập bản thay thế.' },
                ].map((pt) => {
                  const Icon = pt.icon
                  return (
                    <div key={pt.title} className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <div className="w-10 h-10 rounded-xl bg-[#0F2942] text-cyan-300 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{pt.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{pt.desc}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Interactive Estimator Card */}
            <div className="lg:col-span-7">
              <Card className="!p-6 sm:!p-8 border-cyan-200/80 shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 mb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-cyan-700">
                      {selectedLivePostId
                        ? 'Ước tính từ bảng giá thực của tin đăng (Không phải hóa đơn)'
                        : 'Ước tính nhanh chi phí thuê (Mô phỏng tham khảo — không phải hóa đơn)'}
                    </p>
                    <h3 className="text-xl font-bold text-slate-900 mt-0.5">Bảng kê TrueRent</h3>
                  </div>
                  <Badge
                    label={selectedLivePostId ? 'Dữ liệu tin đăng thật' : 'Chế độ mô phỏng'}
                    variant={selectedLivePostId ? 'cyan' : 'warning'}
                  />
                </div>

                {featuredPosts.length > 0 && (
                  <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <label htmlFor="home-truerent-post" className="label">
                      Chọn tin đăng thực tế để áp dụng đơn giá khu trọ (hoặc để chế độ tự nhập)
                    </label>
                    <select
                      id="home-truerent-post"
                      value={selectedLivePostId}
                      onChange={(e) => setSelectedLivePostId(e.target.value)}
                      className="input-field bg-white"
                    >
                      <option value="">Tự nhập giả định tham khảo</option>
                      {featuredPosts.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.title} ({(p.price ?? 0).toLocaleString('vi-VN')} đ/tháng)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  {!selectedLivePostId && (
                    <>
                      <div className="form-group">
                        <label htmlFor="est-rent" className="label">Tiền phòng / tháng (đ)</label>
                        <input
                          id="est-rent"
                          type="number"
                          min={0}
                          step={100000}
                          value={estRent}
                          onChange={(e) => setEstRent(Math.max(0, Number(e.target.value) || 0))}
                          className="input-field font-semibold"
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="est-deposit" className="label">Tiền đặt cọc ban đầu (đ)</label>
                        <input
                          id="est-deposit"
                          type="number"
                          min={0}
                          step={100000}
                          value={estDeposit}
                          onChange={(e) => setEstDeposit(Math.max(0, Number(e.target.value) || 0))}
                          className="input-field font-semibold"
                        />
                      </div>
                      <div className="form-group sm:col-span-2">
                        <label htmlFor="est-service" className="label">Phí dịch vụ (Wifi, rác, xe)</label>
                        <input
                          id="est-service"
                          type="number"
                          min={0}
                          step={50000}
                          value={estService}
                          onChange={(e) => setEstService(Math.max(0, Number(e.target.value) || 0))}
                          className="input-field font-semibold"
                        />
                      </div>
                    </>
                  )}
                  <div className="form-group">
                    <label htmlFor="est-kwh" className="label">
                      {selectedLivePostId ? 'Điện dự kiến / tháng (kWh)' : 'Điện tiêu thụ (kWh × 3.500 đ)'}
                    </label>
                    <input
                      id="est-kwh"
                      type="number"
                      min={0}
                      value={estKwh}
                      onChange={(e) => setEstKwh(Math.max(0, Number(e.target.value) || 0))}
                      className="input-field font-semibold"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="est-water" className="label">
                      {selectedLivePostId ? 'Nước dự kiến / tháng (m³)' : 'Nước tiêu thụ (m³ × 15.000 đ)'}
                    </label>
                    <input
                      id="est-water"
                      type="number"
                      min={0}
                      value={estWaterM3}
                      onChange={(e) => setEstWaterM3(Math.max(0, Number(e.target.value) || 0))}
                      className="input-field font-semibold"
                    />
                  </div>
                </div>

                {selectedLivePostId && liveEstimate ? (
                  <div className="rounded-2xl bg-[#0F2942] text-white p-5 space-y-2.5">
                    {liveEstimate.recurringLines.map((line, idx) => (
                      <div key={`${line.code}-${idx}`} className="flex justify-between gap-2 text-xs text-slate-300">
                        <span>{line.label} ({line.formula})</span>
                        <span className="whitespace-nowrap">{line.amount.toLocaleString('vi-VN')} đ</span>
                      </div>
                    ))}
                    <div className="flex justify-between gap-2 text-xs text-amber-200">
                      <span>{liveEstimate.depositLine.label} ({liveEstimate.depositLine.formula})</span>
                      <span className="whitespace-nowrap">{liveEstimate.depositLine.amount.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="border-t border-white/15 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <span className="block text-xs font-semibold text-cyan-200">Chi phí định kỳ / tháng</span>
                        <span className="text-xl font-extrabold text-white">
                          {liveEstimate.totals.recurringMonthlyTotal.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold text-amber-300">Tổng chuẩn bị tháng đầu</span>
                        <span className="text-xl font-extrabold text-white">
                          {liveEstimate.totals.firstMonthTotal.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                    </div>
                    <div className="border-t border-white/15 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300">
                        {liveEstimate.disclosure.missingCount > 0
                          ? `Còn ${liveEstimate.disclosure.missingCount} điều khoản/chi phí chưa công bố cần hỏi rõ.`
                          : 'Tin đăng đã công bố đủ 8/8 nhóm chi phí & điều khoản.'}
                      </span>
                      <Link
                        to={`/posts/${liveEstimate.postId}`}
                        className="inline-flex items-center gap-1 font-bold text-cyan-300 hover:text-cyan-200"
                      >
                        <span>Xem chi tiết & Checklist trước đặt cọc</span>
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ) : selectedLivePostId && liveEstimating ? (
                  <Skeleton className="h-40 w-full rounded-2xl" />
                ) : (
                  <div className="rounded-2xl bg-[#0F2942] text-white p-5 space-y-2.5">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Tiền phòng cố định</span>
                      <span>{estRent.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Tiền điện ({estKwh} kWh × 3.500 đ)</span>
                      <span>{estElectricCost.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Tiền nước ({estWaterM3} m³ × 15.000 đ)</span>
                      <span>{estWaterCost.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Phí dịch vụ định kỳ</span>
                      <span>{estService.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="flex justify-between text-xs text-amber-200">
                      <span>Tiền đặt cọc ban đầu (1 lần)</span>
                      <span>{estDeposit.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="border-t border-white/15 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <span className="block text-xs font-semibold text-cyan-200">Chi phí định kỳ / tháng</span>
                        <span className="text-2xl font-extrabold text-white">{estTotal.toLocaleString('vi-VN')} đ</span>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold text-amber-300">Tổng chuẩn bị tháng đầu</span>
                        <span className="text-2xl font-extrabold text-white">{estFirstMonthTotal.toLocaleString('vi-VN')} đ</span>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* 7. DÀNH CHO CHỦ TRỌ & ĐỘI NGŨ VẬN HÀNH (Rich Navy Split Showcase) */}
      <section id="landlord-section" className="scroll-mt-16 py-16 sm:py-20 bg-gradient-to-br from-[#091A2B] via-[#0F2942] to-[#134263] text-white">
        <div className="page-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <Badge label="Dành cho Chủ trọ & Cộng tác viên" variant="cyan" />
              <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight">
                Vận hành toàn bộ khu trọ trên một nền tảng thống nhất
              </h2>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                Từ quản lý khu trọ, phòng, biên bản bàn giao, hợp đồng cư dân đến chốt điện nước, phát hành hóa đơn và đối soát VietQR — tất cả đồng bộ xuyên suốt cho chủ trọ, cộng tác viên và cư dân.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to={landlordTarget}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#091A2B] font-bold text-sm transition-colors shadow-lg"
                >
                  <GridIcon className="w-4 h-4" />
                  <span>{user ? 'Mở Dashboard quản lý' : 'Đăng nhập Chủ trọ'}</span>
                </Link>
                {!user && (
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 font-semibold text-sm transition-colors"
                  >
                    Tạo tài khoản miễn phí
                  </Link>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {LANDLORD_LIVE_MODULES.map((m) => {
                const Icon = m.icon
                return (
                  <div
                    key={m.name}
                    className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 hover:bg-white/15 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <Icon className="w-5 h-5 text-cyan-300" />
                      <Badge label="Sẵn sàng" variant="success" />
                    </div>
                    <p className="text-sm font-bold text-white">{m.name}</p>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{m.detail}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 8. TIN CẬY, BẢO MẬT & FINAL CTA */}
      <section id="trust" className="scroll-mt-16 py-16 bg-white">
        <div className="page-container space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card hover className="!p-6">
              <div className="w-11 h-11 rounded-2xl bg-cyan-50 text-cyan-700 flex items-center justify-center mb-4">
                <ShieldCheckIcon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">Kiểm soát quyền sở hữu nghiêm ngặt</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Mọi thao tác khu trọ, phòng, hợp đồng và hóa đơn đều được xác thực quyền sở hữu nghiêm ngặt theo từng tài khoản.
              </p>
            </Card>
            <Card hover className="!p-6">
              <div className="w-11 h-11 rounded-2xl bg-cyan-50 text-cyan-700 flex items-center justify-center mb-4">
                <UsersIcon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">Phân quyền cộng tác viên đúng phạm vi</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                CTV chỉ xem danh sách phòng trống tại khu trọ được cấp phép, không thể đọc hợp đồng hay dữ liệu khách thuê.
              </p>
            </Card>
            <Card hover className="!p-6">
              <div className="w-11 h-11 rounded-2xl bg-cyan-50 text-cyan-700 flex items-center justify-center mb-4">
                <CheckCircleIcon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">Số liệu hóa đơn chính xác & chống trùng kỳ</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Mỗi khoản thu được tính tròn đồng nhất quán, khóa số liệu ngay khi phát hành và ngăn phát sinh hai hóa đơn hiệu lực trong cùng một kỳ.
              </p>
            </Card>
          </div>
        </div>
      </section>
      <TrueRentCompareTray />
    </Layout>
  )
}
