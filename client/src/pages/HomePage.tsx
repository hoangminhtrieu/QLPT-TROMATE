import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import {
  BarChartIcon,
  BoltIcon,
  BuildingIcon,
  CheckCircleIcon,
  FileTextIcon,
  GridIcon,
  HomeIcon,
  KeyIcon,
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
    desc: 'Gọn gàng, tối ưu chi phí cho sinh viên và người đi làm.',
    icon: HomeIcon,
    tag: 'Sprint 11 · Planned',
  },
  {
    id: 'studio',
    title: 'Studio',
    desc: 'Không gian khép kín hiện đại, đầy đủ tiện nghi cơ bản.',
    icon: KeyIcon,
    tag: 'Sprint 11 · Planned',
  },
  {
    id: 'can-ho-mini',
    title: 'Căn hộ mini',
    desc: 'Diện tích rộng rãi, tách biệt khu bếp và sinh hoạt.',
    icon: BuildingIcon,
    tag: 'Sprint 11 · Planned',
  },
  {
    id: 'phong-o-ghep',
    title: 'Phòng ở ghép',
    desc: 'Chia sẻ chi phí thuê và điện nước minh bạch theo đầu người.',
    icon: UsersIcon,
    tag: 'Sprint 11 · Planned',
  },
]

const TRUE_RENT_ITEMS = [
  { label: 'Tiền phòng cố định', detail: 'Niêm yết rõ theo tháng, không phát sinh ẩn', icon: HomeIcon },
  { label: 'Điện theo công tơ', detail: 'Đơn giá kWh cấu hình trực tiếp theo từng khu trọ', icon: BoltIcon },
  { label: 'Nước & Dịch vụ', detail: 'Phí nước, rác, wifi, gửi xe tính toán minh bạch', icon: ReceiptIcon },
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
      {/* B. HERO FULL-WIDTH */}
      <section ref={heroSection} className="relative scroll-mt-16 bg-[#0B1F33] text-white overflow-hidden">
        <img
          src="/images/hero-residence.jpg"
          alt="Không gian khu căn hộ và nhà trọ hiện đại"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
          loading="eager"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F33]/95 via-[#0F2942]/85 to-[#0D5C63]/75" />

        <div className="relative page-container py-16 sm:py-24">
          <div className="max-w-3xl mb-10">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-teal-400/15 text-teal-200 border border-teal-300/30 mb-5">
              Nền tảng PropTech cho Người thuê & Chủ trọ
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight mb-4">
              Tìm trọ phù hợp. An tâm mỗi ngày.
            </h1>
            <p className="text-slate-200 text-base sm:text-lg leading-relaxed max-w-2xl">
              TrọMate kết nối nhu cầu tìm phòng minh bạch với hệ thống quản lý khu trọ,
              biểu giá điện nước và phân quyền cộng tác viên chuẩn hóa.
            </p>
          </div>

          {/* Search Bar */}
          <form
            onSubmit={handleHeroSearch}
            aria-label="Xem tiêu chí tìm phòng"
            aria-describedby="hero-search-note"
            className="bg-white rounded-2xl p-3 sm:p-4 shadow-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-slate-900"
          >
            <div className="lg:col-span-4">
              <label htmlFor="hero-location" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1 px-1">
                Địa điểm
              </label>
              <input
                id="hero-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Quận, phường, gần trường..."
                maxLength={120}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="hero-price" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1 px-1">
                Giá thuê / tháng
              </label>
              <select
                id="hero-price"
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-500 focus:outline-none"
              >
                <option value="">Tất cả mức giá</option>
                <option value="Dưới 3 triệu">Dưới 3 triệu</option>
                <option value="3 - 5 triệu">3 - 5 triệu</option>
                <option value="5 - 8 triệu">5 - 8 triệu</option>
                <option value="Trên 8 triệu">Trên 8 triệu</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="hero-type" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1 px-1">
                Loại phòng
              </label>
              <select
                id="hero-type"
                value={roomType}
                onChange={(e) => setRoomType(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-500 focus:outline-none"
              >
                <option value="">Tất cả loại phòng</option>
                <option value="Phòng đơn">Phòng đơn</option>
                <option value="Studio">Studio</option>
                <option value="Căn hộ mini">Căn hộ mini</option>
                <option value="Phòng ở ghép">Phòng ở ghép</option>
              </select>
            </div>

            <div className="lg:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full h-[42px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#0F2942] hover:bg-[#153A5B] text-white text-sm font-semibold transition-colors"
              >
                <SearchIcon className="w-4 h-4" />
                <span>Xem tiêu chí</span>
              </button>
            </div>
            <p id="hero-search-note" className="text-xs text-slate-600 sm:col-span-2 lg:col-span-12 px-1">
              Tìm kiếm phòng công khai đang phát triển.
            </p>
          </form>
        </div>
      </section>

      {/* C. PHÒNG TRỌ NỔI BẬT (Honest PLANNED State) */}
      <section id="featured-rooms" aria-labelledby="marketplace-heading" className="scroll-mt-16 py-16 bg-[#FAF9F6] border-b border-slate-200">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-700 mb-1">
                Marketplace · Sprint 11
              </span>
              <h2 id="marketplace-heading" ref={marketplaceHeading} tabIndex={-1} className="scroll-mt-24 text-2xl sm:text-3xl font-bold text-slate-900">
                Tìm phòng trọ
              </h2>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
              Đang phát triển
            </span>
          </div>

          <Card className="flex items-start gap-4" role="status">
            <div className="rounded-xl bg-teal-50 p-3 text-teal-700">
              <BuildingIcon aria-hidden="true" className="h-6 w-6" />
            </div>
            <div className="min-w-0 space-y-1">
              <h3 className="font-semibold text-slate-900">Tin đăng công khai chưa khả dụng</h3>
              <p className="text-sm text-slate-600">Tính năng tìm phòng sẽ mở khi Marketplace có dữ liệu tin đăng công khai.</p>
              <Link to="/tim-phong" className="inline-block text-sm font-semibold text-teal-700 hover:underline">Mở bộ lọc tìm phòng</Link>
              {criteria.length > 0 && (
                <p className="break-words text-sm text-teal-800">Tiêu chí đã nhập · {criteria.join(' · ')}</p>
              )}
            </div>
          </Card>
        </div>
      </section>

      {/* D. KHÁM PHÁ THEO NHU CẦU */}
      <section id="discovery" className="scroll-mt-16 py-16 bg-white border-b border-slate-200">
        <div className="page-container">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
              Khám phá theo nhu cầu
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Phân nhóm chỗ ở rõ ràng giúp người tìm trọ lọc nhanh theo ngân sách và thói quen sinh hoạt.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {ROOM_CATEGORIES.map((cat) => {
              const Icon = cat.icon
              return (
                <Card key={cat.id} id={cat.id} className="scroll-mt-20 flex flex-col justify-between">
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mb-1.5">{cat.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">{cat.desc}</p>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">{cat.tag}</span>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* E. TRỌMATE TRUE RENT */}
      <section id="truerent" className="scroll-mt-16 py-16 bg-[#FAF9F6] border-b border-slate-200">
        <div className="page-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-700 mb-2">
                TrọMate TrueRent · Minh họa cấu trúc chi phí
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">
                Biết trước tổng chi phí thực tế mỗi tháng
              </h2>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-6">
                Thay vì chỉ xem giá phòng niêm yết, TrueRent minh họa đầy đủ các khoản cấu thành chi phí hàng tháng
                (tiền phòng + điện + nước + dịch vụ). Tính năng tính toán tự động sẽ kích hoạt theo Sprint 06–07.
              </p>
              <div className="space-y-3">
                {TRUE_RENT_ITEMS.map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.label} className="flex items-start gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="w-9 h-9 rounded-lg bg-[#0F2942] text-teal-300 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                        <p className="text-xs text-slate-600">{item.detail}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="lg:col-span-6">
              <Card className="bg-white border-slate-200 p-6 sm:p-8">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Ví dụ cấu trúc hóa đơn
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">Bảng kê TrueRent (Minh họa)</h3>
                  </div>
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                    Sprint 06–07
                  </span>
                </div>
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-600">Tiền thuê phòng</dt>
                    <dd className="font-medium text-slate-900">Theo hợp đồng</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-600">Tiền điện (kWh × đơn giá khu trọ)</dt>
                    <dd className="font-medium text-slate-900">Cấu hình tại US-026</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-600">Tiền nước (m³ hoặc đầu người)</dt>
                    <dd className="font-medium text-slate-900">Cấu hình tại US-027</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-slate-600">Phí dịch vụ (Wifi, rác, giữ xe)</dt>
                    <dd className="font-medium text-slate-900">Cấu hình tại US-028</dd>
                  </div>
                  <div className="border-t border-slate-200 pt-3 flex justify-between items-center">
                    <dt className="font-bold text-slate-900">Tổng chi phí dự kiến</dt>
                    <dd className="font-bold text-teal-700">Tổng hợp minh bạch</dd>
                  </div>
                </dl>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* F. TIN CẬY VÀ MINH BẠCH */}
      <section id="trust" className="scroll-mt-16 py-16 bg-white border-b border-slate-200">
        <div className="page-container">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
              Tin cậy và minh bạch dữ liệu
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Mọi thao tác thay đổi dữ liệu khu trọ và phân quyền cộng tác viên đều được kiểm soát theo vai trò.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <ShieldCheckIcon className="w-6 h-6 text-teal-600 mb-3" />
              <h3 className="font-bold text-slate-900 mb-1.5">Kiểm soát quyền sở hữu</h3>
              <p className="text-sm text-slate-600">
                Chỉ chủ trọ sở hữu khu trọ mới có quyền chỉnh sửa, ngưng hoạt động hoặc cấu hình tài khoản ngân hàng.
              </p>
            </Card>
            <Card>
              <UsersIcon className="w-6 h-6 text-teal-600 mb-3" />
              <h3 className="font-bold text-slate-900 mb-1.5">Cộng tác viên đúng phạm vi</h3>
              <p className="text-sm text-slate-600">
                Cộng tác viên chỉ xem được nguồn phòng thuộc khu trọ đã được chủ trọ cấp phép trên hệ thống.
              </p>
            </Card>
            <Card>
              <CheckCircleIcon className="w-6 h-6 text-teal-600 mb-3" />
              <h3 className="font-bold text-slate-900 mb-1.5">Trạng thái phòng cập nhật</h3>
              <p className="text-sm text-slate-600">
                Theo dõi trực tiếp các khu trọ đang hoạt động hoặc ngưng hoạt động từ dữ liệu MySQL thực tế.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* G. DÀNH CHO CHỦ TRỌ (Dark Navy Section) */}
      <section id="landlord-section" className="scroll-mt-16 py-16 bg-[#0F2942] text-white">
        <div className="page-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-300 mb-2">
                Dành cho Chủ trọ
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold mb-3">
                Quản lý khu trọ, cấu hình điện nước và đội ngũ cộng tác viên
              </h2>
              <p className="text-slate-300 text-sm sm:text-base max-w-2xl mb-6">
                Các chức năng quản lý khu trọ, giá điện, giá nước, phí dịch vụ, tài khoản ngân hàng
                và phân quyền cộng tác viên đã kết nối trực tiếp với MySQL và sẵn sàng sử dụng.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to={landlordTarget}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-sm transition-colors"
                >
                  <GridIcon className="w-4 h-4" />
                  <span>{user ? 'Mở Dashboard quản lý' : 'Đăng nhập Chủ trọ'}</span>
                </Link>
                {!user && (
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm transition-colors"
                  >
                    Tạo tài khoản mới
                  </Link>
                )}
              </div>
            </div>
            <div className="lg:col-span-4 grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white/10 rounded-xl p-4 border border-white/10">
                <BuildingIcon className="w-5 h-5 text-teal-300 mb-2" />
                <p className="font-semibold">Khu trọ</p>
                <p className="text-slate-300 mt-0.5">Đã hoạt động</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4 border border-white/10">
                <BoltIcon className="w-5 h-5 text-teal-300 mb-2" />
                <p className="font-semibold">Điện & Nước</p>
                <p className="text-slate-300 mt-0.5">Đã hoạt động</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4 border border-white/10">
                <FileTextIcon className="w-5 h-5 text-slate-400 mb-2" />
                <p className="font-semibold">Hợp đồng</p>
                <p className="text-slate-400 mt-0.5">Sprint 05</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4 border border-white/10">
                <BarChartIcon className="w-5 h-5 text-slate-400 mb-2" />
                <p className="font-semibold">Hóa đơn VietQR</p>
                <p className="text-slate-400 mt-0.5">Sprint 07–08</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  )
}
