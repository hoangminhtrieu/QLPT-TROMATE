import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Badge from './Badge'
import {
  BuildingIcon,
  ChevronRightIcon,
  FileTextIcon,
  KeyIcon,
  LogOutIcon,
  LogoMark,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from './Icons'

interface HeaderProps {
  role?: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
  onLogout?: () => void
  userEmail?: string
  userFullName?: string
  userAvatarUrl?: string | null
  roleLabel?: string
  unreadNotifications?: number
  hasAccountSidebar?: boolean
  onOpenAccountDrawer?: () => void
}

export default function Header({
  role = 'guest',
  onLogout,
  userEmail,
  userFullName,
  userAvatarUrl,
  roleLabel,
  unreadNotifications = 0,
  hasAccountSidebar = false,
  onOpenAccountDrawer,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [openMenu, setOpenMenu] = useState<'find' | 'explore' | null>(null)
  const [quickQuery, setQuickQuery] = useState('')
  const navigate = useNavigate()

  const isAuthenticated = role !== 'guest'
  const landlordHref = role === 'landlord' ? '/houses' : isAuthenticated ? '/dashboard' : '/login'

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault()
    setOpenMenu(null)
    setMobileMenuOpen(false)
    navigate({ pathname: '/tim-phong', search: quickQuery.trim() ? new URLSearchParams({ q: quickQuery.trim() }).toString() : '' })
  }
  const toggleMenu = (menu: 'find' | 'explore') => {
    setOpenMenu((current) => current === menu ? null : menu)
  }

  return (
    <header
      className="bg-white/95 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-50 shadow-[0_1px_2px_rgba(15,41,66,0.04)]"
    >
      <div className="page-container">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Mobile Account Drawer Trigger (when inside Account Center) + Logo */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {isAuthenticated && hasAccountSidebar && onOpenAccountDrawer && (
              <button
                type="button"
                onClick={onOpenAccountDrawer}
                aria-label="Mở menu tài khoản"
                className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2942] transition-colors"
              >
                <UsersIcon className="w-5 h-5" />
              </button>
            )}
            <Link
              to="/"
              className="flex items-center gap-2.5 flex-shrink-0"
              onClick={() => {
                setMobileMenuOpen(false)
                setOpenMenu(null)
              }}
            >
              <LogoMark className="w-8 h-8" />
              <div>
                <span className="text-lg font-bold tracking-tight text-slate-900 block leading-none">
                  TrọMate
                </span>
                <span className="text-[11px] text-slate-500 hidden sm:block mt-0.5">
                  PropTech All-in-One
                </span>
              </div>
            </Link>
          </div>

          {/* Quick Search (Desktop) */}
          <form onSubmit={handleQuickSearch} className="hidden lg:flex items-center flex-1 max-w-xs">
            <div className="relative w-full">
              <button type="submit" aria-label="Xem tiêu chí tìm phòng" className="absolute inset-y-0 left-0 grid place-items-center w-9 rounded-full text-teal-700">
                <SearchIcon className="w-4 h-4" />
              </button>
              <input
                type="search"
                value={quickQuery}
                maxLength={120}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Nhập khu vực, loại phòng..."
                aria-label="Tiêu chí tìm phòng"
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-100 border border-transparent rounded-full focus:bg-white focus:border-teal-500 focus:outline-none transition-colors"
              />
            </div>
          </form>

          {/* Desktop Mega-Menu Navigation */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-1"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setOpenMenu(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && openMenu) {
                event.currentTarget.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus()
                setOpenMenu(null)
              }
            }}
          >
            {/* Mega Menu: Tìm phòng */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('find')}
                aria-expanded={openMenu === 'find'}
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                Tìm phòng
              </button>
              {openMenu === 'find' && (
                <div className="absolute left-0 top-full mt-1 w-[480px] bg-white rounded-2xl shadow-xl border border-slate-200 p-5 grid grid-cols-2 gap-4 z-50">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                      Loại hình chỗ ở
                    </p>
                    <ul className="space-y-1.5">
                      {[
                        { label: 'Phòng đơn tiêu chuẩn', href: '/#phong-don' },
                        { label: 'Studio khép kín', href: '/#studio' },
                        { label: 'Căn hộ mini', href: '/#can-ho-mini' },
                        { label: 'Phòng ở ghép', href: '/#phong-o-ghep' },
                      ].map((item) => (
                        <li key={item.label}>
                          <a
                            href={item.href}
                            onClick={() => setOpenMenu(null)}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-800"
                          >
                            <span>{item.label}</span>
                            <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex flex-col justify-between">
                    <div className="relative h-24 overflow-hidden">
                      <img src="/images/cat-mini-apt.jpg" alt="Không gian phòng trọ TrọMate" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#091A2B]/70 to-transparent" />
                      <div className="absolute top-2 left-2">
                        <Badge label="Đang hoạt động" variant="success" />
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-semibold text-slate-900 mb-1">
                        Marketplace tìm phòng
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Tìm kiếm trực quan trên bản đồ, lọc theo bán kính, mức giá và tiện ích.
                      </p>
                      <Link
                        to="/tim-phong"
                        onClick={() => setOpenMenu(null)}
                        className="text-xs font-semibold text-cyan-700 hover:underline mt-2.5 inline-block"
                      >
                        Mở bộ lọc tìm phòng →
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Mega Menu: Khám phá */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('explore')}
                aria-expanded={openMenu === 'explore'}
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                Khám phá
              </button>
              {openMenu === 'explore' && (
                <div className="absolute left-0 top-full mt-1 w-[440px] bg-white rounded-2xl shadow-xl border border-slate-200 p-5 space-y-2.5 z-50">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Minh bạch & Trải nghiệm thuê trọ
                  </p>
                  <a
                    href="/#truerent"
                    onClick={() => setOpenMenu(null)}
                    className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    <FileTextIcon className="w-5 h-5 text-teal-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">TrọMate TrueRent</p>
                      <p className="text-xs text-slate-600">Minh họa tổng chi phí thực tế gồm phòng, điện, nước và dịch vụ.</p>
                    </div>
                  </a>
                  <a
                    href="/#trust"
                    onClick={() => setOpenMenu(null)}
                    className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    <ShieldCheckIcon className="w-5 h-5 text-teal-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Tin cậy & Minh bạch</p>
                      <p className="text-xs text-slate-600">Cơ chế phân quyền chủ trọ, cộng tác viên và cập nhật phòng trống.</p>
                    </div>
                  </a>
                </div>
              )}
            </div>

            {/* Dành cho chủ trọ */}
            <Link
              to={landlordHref}
              onClick={() => setOpenMenu(null)}
              className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              Dành cho chủ trọ
            </Link>
          </nav>

          {/* Auth / User Actions */}
          <div className="hidden md:flex items-center gap-2 flex-shrink-0">
            {isAuthenticated ? (
              <>
                {(role === 'landlord' || role === 'collaborator' || role === 'admin') && (
                  <Link
                    to="/account/post-new"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#091A2B] text-xs font-bold transition-colors"
                  >
                    <KeyIcon className="w-3.5 h-3.5" />
                    <span>Đăng tin</span>
                  </Link>
                )}
                <Link
                  to="/notifications"
                  aria-label="Thông báo hệ thống"
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                >
                  <FileTextIcon className="w-4 h-4" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </span>
                  )}
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
                >
                  {userAvatarUrl ? (
                    <img
                      src={userAvatarUrl}
                      alt={userFullName || 'Avatar'}
                      className="w-7 h-7 rounded-full object-cover border border-cyan-400"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-[#0F2942] text-white flex items-center justify-center text-[11px] font-bold">
                      {((userFullName || userEmail)?.[0] || 'U').toUpperCase()}
                    </span>
                  )}
                  <span className="max-w-[120px] truncate">{userFullName || 'Tài khoản'}</span>
                  {roleLabel && (
                    <span className="hidden xl:inline-block rounded-full bg-[#0F2942]/10 text-[#0F2942] px-2 py-0.5 text-[10px] font-bold">
                      {roleLabel}
                    </span>
                  )}
                </Link>
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    aria-label="Đăng xuất"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  >
                    <LogOutIcon className="w-4 h-4" />
                    <span className="hidden lg:inline">Đăng xuất</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#0F2942] hover:bg-[#153A5B] text-white transition-colors"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div id="mobile-navigation" className="md:hidden border-t border-slate-200 py-4 space-y-2">
            <form onSubmit={handleQuickSearch} className="mb-3">
              <div className="relative">
                <button type="submit" aria-label="Xem tiêu chí tìm phòng" className="absolute inset-y-0 left-0 grid place-items-center w-9 rounded-lg text-teal-700">
                  <SearchIcon className="w-4 h-4" />
                </button>
                <input
                  type="search"
                  value={quickQuery}
                  maxLength={120}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Nhập khu vực, loại phòng..."
                  aria-label="Tiêu chí tìm phòng"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-100 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </form>
            <Link to="/tim-phong" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
              <KeyIcon className="w-4 h-4" /> Tìm phòng
            </Link>
            <a href="/#truerent" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
              <ShieldCheckIcon className="w-4 h-4" /> Khám phá TrueRent
            </a>
            <Link to={landlordHref} onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
              <BuildingIcon className="w-4 h-4" /> Dành cho chủ trọ
            </Link>
            <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-teal-50 text-teal-800">
                    <UsersIcon className="w-4 h-4" /> Vào Dashboard
                  </Link>
                  {onLogout && (
                    <button type="button" onClick={() => { setMobileMenuOpen(false); onLogout() }} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 text-left">
                      <LogOutIcon className="w-4 h-4" /> Đăng xuất
                    </button>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="text-center px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700">
                    Đăng nhập
                  </Link>
                  <Link to="/signup" onClick={() => setMobileMenuOpen(false)} className="text-center px-3 py-2 rounded-lg text-sm font-semibold bg-[#0F2942] text-white">
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
