import { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import Badge from './Badge'
import {
  BarChartIcon,
  BoltIcon,
  BookmarkIcon,
  BuildingIcon,
  ChatBubbleIcon,
  ClockIcon,
  FileTextIcon,
  GridIcon,
  KeyIcon,
  LogOutIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from './Icons'
import { AccountRole, ROLE_META } from '../services/accountCenterApi'

export interface SidebarItem {
  label: string
  to: string
  icon: ReactNode
  badge?: string
}

export interface SidebarGroup {
  heading: string
  items: SidebarItem[]
}

interface SidebarProps {
  role: string
  user?: {
    id: number
    email: string
    fullName: string
    phone?: string | null
    avatarUrl?: string | null
  } | null
  authorizedRoles?: AccountRole[]
  activeRole?: AccountRole
  onSwitchRole?: (role: AccountRole) => void
  unreadNotifications?: number
  darkSurface?: boolean
  onToggleDarkSurface?: () => void
  onLogout?: () => void
  mobileOpen?: boolean
  onCloseMobile?: () => void
}

function getInitials(name?: string, email?: string): string {
  const src = (name || email || 'TM').trim()
  const parts = src.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'TM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function buildAccountSidebarGroups(
  normalizedRole: string,
  unreadNotifications = 0
): SidebarGroup[] {
  const notifBadge = unreadNotifications > 0 ? String(unreadNotifications) : undefined

  const groups: SidebarGroup[] = [
    {
      heading: 'Tổng quan tài khoản',
      items: [
        { label: 'Bảng điều khiển', to: '/dashboard', icon: <GridIcon className="w-4 h-4" /> },
        { label: 'Quản lý tài khoản', to: '/account/profile', icon: <UsersIcon className="w-4 h-4" /> },
        {
          label: 'Thông báo hệ thống',
          to: '/notifications',
          icon: <ClockIcon className="w-4 h-4" />,
          badge: notifBadge,
        },
      ],
    },
  ]

  if (normalizedRole === 'landlord') {
    groups.push(
      {
        heading: 'Tin đăng & Khách hẹn',
        items: [
          { label: 'Đăng tin mới (Wizard)', to: '/account/post-new', icon: <KeyIcon className="w-4 h-4" /> },
          { label: 'Danh sách tin đăng', to: '/account/posts', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Lịch hẹn xem phòng', to: '/appointments', icon: <ClockIcon className="w-4 h-4" /> },
          { label: 'Hộp thư & Tin nhắn', to: '/chat', icon: <ChatBubbleIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Tài sản & Khu trọ',
        items: [
          { label: 'Quản lý khu trọ', to: '/houses', icon: <BuildingIcon className="w-4 h-4" /> },
          { label: 'Tổng quan phòng', to: '/houses/overview', icon: <GridIcon className="w-4 h-4" /> },
          { label: 'Bảng thông báo khu trọ', to: '/announcements', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Bảo trì & sự cố', to: '/maintenance', icon: <ShieldCheckIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Hợp đồng & Thu chi',
        items: [
          { label: 'Hợp đồng cư dân', to: '/contracts', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Điện nước & chỉ số', to: '/utilities', icon: <BoltIcon className="w-4 h-4" /> },
          { label: 'Hóa đơn & công nợ', to: '/invoices', icon: <ReceiptIcon className="w-4 h-4" /> },
          { label: 'Thanh toán tiền thuê VietQR', to: '/payments', icon: <BarChartIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Cộng tác & Dịch vụ',
        items: [
          { label: 'Giới thiệu & CTV', to: '/account/referrals', icon: <UsersIcon className="w-4 h-4" /> },
          {
            label: 'Hội viên & gói tin',
            to: '/account/membership',
            icon: <ShieldCheckIcon className="w-4 h-4" />,
            badge: 'Đề xuất',
          },
          {
            label: 'Ví dịch vụ đăng tin',
            to: '/account/wallet',
            icon: <ReceiptIcon className="w-4 h-4" />,
            badge: 'DEMO',
          },
        ],
      }
    )
  } else if (normalizedRole === 'collaborator' || normalizedRole === 'ctv') {
    groups.push(
      {
        heading: 'Cộng tác viên & Tin đăng',
        items: [
          { label: 'Nguồn phòng được cấp', to: '/rooms', icon: <BuildingIcon className="w-4 h-4" /> },
          { label: 'Đăng tin mới (Wizard)', to: '/account/post-new', icon: <KeyIcon className="w-4 h-4" /> },
          { label: 'Danh sách tin của tôi', to: '/account/posts', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Mã giới thiệu & Lead', to: '/account/referrals', icon: <UsersIcon className="w-4 h-4" /> },
          { label: 'Lịch hẹn xem phòng', to: '/appointments', icon: <ClockIcon className="w-4 h-4" /> },
          { label: 'Hộp thư & Tin nhắn', to: '/chat', icon: <ChatBubbleIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Gói dịch vụ',
        items: [
          {
            label: 'Hội viên & gói tin',
            to: '/account/membership',
            icon: <ShieldCheckIcon className="w-4 h-4" />,
            badge: 'Đề xuất',
          },
          {
            label: 'Ví dịch vụ đăng tin',
            to: '/account/wallet',
            icon: <ReceiptIcon className="w-4 h-4" />,
            badge: 'DEMO',
          },
        ],
      }
    )
  } else if (normalizedRole === 'tenant') {
    groups.push(
      {
        heading: 'Không gian cư dân',
        items: [
          { label: 'Hợp đồng của tôi', to: '/my-contracts', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Hóa đơn tiền thuê', to: '/invoices', icon: <ReceiptIcon className="w-4 h-4" /> },
          { label: 'Thanh toán & lịch sử VietQR', to: '/payments', icon: <BarChartIcon className="w-4 h-4" /> },
          { label: 'Điện nước & chỉ số', to: '/utilities', icon: <BoltIcon className="w-4 h-4" /> },
          { label: 'Bảng thông báo khu trọ', to: '/announcements', icon: <BuildingIcon className="w-4 h-4" /> },
          { label: 'Bảo trì & sự cố', to: '/maintenance', icon: <ShieldCheckIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Tìm trọ & Cộng đồng',
        items: [
          { label: 'Tìm phòng & Bản đồ', to: '/tim-phong', icon: <SearchIcon className="w-4 h-4" /> },
          { label: 'Tin đã lưu & Bài của tôi', to: '/account/posts', icon: <BookmarkIcon className="w-4 h-4" /> },
          { label: 'Đăng tìm ở ghép / Review', to: '/account/post-new', icon: <KeyIcon className="w-4 h-4" /> },
          { label: 'Lịch hẹn xem phòng', to: '/appointments', icon: <ClockIcon className="w-4 h-4" /> },
          { label: 'Hộp thư & Tin nhắn', to: '/chat', icon: <ChatBubbleIcon className="w-4 h-4" /> },
        ],
      }
    )
  } else if (normalizedRole === 'admin') {
    groups.push({
      heading: 'Quản trị & Kiểm duyệt',
      items: [
        { label: 'Hàng đợi kiểm duyệt báo cáo', to: '/admin/moderation', icon: <ShieldCheckIcon className="w-4 h-4" /> },
        { label: 'Xác minh Trust Passport', to: '/admin/trust-passport', icon: <ShieldCheckIcon className="w-4 h-4" /> },
        { label: 'Thu thập & Kiểm duyệt nguồn tin', to: '/admin/listing-imports', icon: <SearchIcon className="w-4 h-4" /> },
        { label: 'Người dùng & Đa vai trò', to: '/admin/users', icon: <UsersIcon className="w-4 h-4" /> },
        { label: 'Nhật ký Audit hệ thống', to: '/admin/audit-logs', icon: <BarChartIcon className="w-4 h-4" /> },
      ],
    })
  } else {
    // SEEKER default
    groups.push({
      heading: 'Tìm phòng & Tương tác',
      items: [
        { label: 'Tìm phòng & TrueRent', to: '/tim-phong', icon: <SearchIcon className="w-4 h-4" /> },
        { label: 'Tin đã lưu & Bài cộng đồng', to: '/account/posts', icon: <BookmarkIcon className="w-4 h-4" /> },
        { label: 'Đăng tìm ở ghép / Review', to: '/account/post-new', icon: <KeyIcon className="w-4 h-4" /> },
        { label: 'Lịch hẹn xem phòng', to: '/appointments', icon: <ClockIcon className="w-4 h-4" /> },
        { label: 'Hộp thư & Tin nhắn', to: '/chat', icon: <ChatBubbleIcon className="w-4 h-4" /> },
      ],
    })
  }

  groups.push({
    heading: 'Trợ giúp',
    items: [
      { label: 'Trung tâm hỗ trợ & FAQ', to: '/account/support', icon: <ShieldCheckIcon className="w-4 h-4" /> },
    ],
  })

  return groups
}

export default function Sidebar({
  role,
  user,
  authorizedRoles = [],
  activeRole,
  onSwitchRole,
  unreadNotifications = 0,
  darkSurface = false,
  onToggleDarkSurface,
  onLogout,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const normalized = (activeRole || role || 'seeker').toLowerCase()
  const currentRoleKey = (activeRole || role.toUpperCase()) as AccountRole
  const roleInfo = ROLE_META[currentRoleKey] || ROLE_META.SEEKER
  const groups = buildAccountSidebarGroups(normalized, unreadNotifications)
  const canPostListing = ['landlord', 'collaborator', 'ctv'].includes(normalized)
  const isAdminContext = normalized === 'admin'

  const renderPanelContent = (isMobileDrawer: boolean) => (
    <div
      className={`flex flex-col h-full ${
        darkSurface
          ? 'bg-[#0B1F3A] text-slate-100 border-slate-800'
          : 'bg-white text-slate-900 border-slate-200/90'
      }`}
    >
      {/* Mobile Drawer Top Header */}
      {isMobileDrawer && (
        <div
          className={`flex items-center justify-between px-4 py-3 border-b ${
            darkSurface ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <span className="text-sm font-bold tracking-tight">Trung tâm tài khoản</span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng menu tài khoản"
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              darkSurface ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Đóng ✕
          </button>
        </div>
      )}

      {/* User Identity & Multi-Role Switcher Card */}
      {user && (
        <div
          className={`p-4 border-b ${
            darkSurface ? 'border-slate-800 bg-[#0F2942]/80' : 'border-slate-200/80 bg-slate-50/80'
          }`}
        >
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="w-11 h-11 rounded-full object-cover border-2 border-cyan-400 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#0F2942] text-white border-2 border-cyan-400 font-extrabold text-sm flex items-center justify-center shrink-0">
                {getInitials(user.fullName, user.email)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p
                className={`text-sm font-bold truncate ${
                  darkSurface ? 'text-white' : 'text-slate-900'
                }`}
              >
                {user.fullName}
              </p>
              <p
                className={`text-[11px] truncate ${
                  darkSurface ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Mã TK #{user.id} · {user.phone || user.email}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <Badge label={roleInfo.shortLabel} variant={roleInfo.badgeVariant} />
            {onToggleDarkSurface && (
              <button
                type="button"
                onClick={onToggleDarkSurface}
                aria-label="Đổi giao diện thanh điều hướng"
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors ${
                  darkSurface
                    ? 'border-slate-700 bg-slate-800/80 text-cyan-300 hover:bg-slate-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {darkSurface ? 'Nền sáng' : 'Nền tối'}
              </button>
            )}
          </div>

          {/* Multi-Role Context Switcher (only rendered when backend granted >1 role) */}
          {authorizedRoles.length > 1 && onSwitchRole && (
            <div className="mt-3 pt-3 border-t border-slate-200/40">
              <label
                htmlFor={isMobileDrawer ? 'mobile-role-switcher' : 'desktop-role-switcher'}
                className={`block text-[10px] font-bold uppercase tracking-wider mb-1.5 ${
                  darkSurface ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                Chuyển ngữ cảnh vai trò ({authorizedRoles.length})
              </label>
              <select
                id={isMobileDrawer ? 'mobile-role-switcher' : 'desktop-role-switcher'}
                value={currentRoleKey}
                onChange={(e) => onSwitchRole(e.target.value as AccountRole)}
                className={`w-full rounded-xl px-2.5 py-1.5 text-xs font-semibold border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${
                  darkSurface
                    ? 'bg-[#091A2B] border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-800'
                }`}
              >
                {authorizedRoles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r]?.label || r}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Primary Quick Action */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {canPostListing ? (
              <Link
                to="/account/post-new"
                onClick={onCloseMobile}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#091A2B] font-bold text-xs py-2 px-3 transition-colors shadow-sm"
              >
                <KeyIcon className="w-3.5 h-3.5" />
                <span>Đăng tin mới</span>
              </Link>
            ) : isAdminContext ? (
              <Link
                to="/admin/moderation"
                onClick={onCloseMobile}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#091A2B] font-bold text-xs py-2 px-3 transition-colors shadow-sm"
              >
                <ShieldCheckIcon className="w-3.5 h-3.5" />
                <span>Hàng đợi kiểm duyệt</span>
              </Link>
            ) : (
              <Link
                to="/tim-phong"
                onClick={onCloseMobile}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#091A2B] font-bold text-xs py-2 px-3 transition-colors shadow-sm"
              >
                <SearchIcon className="w-3.5 h-3.5" />
                <span>Tìm phòng ngay</span>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="space-y-5 flex-1 overflow-y-auto px-3.5 py-4">
        {groups.map((group) => (
          <div key={group.heading}>
            <p
              className={`px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider ${
                darkSurface ? 'text-slate-400' : 'text-slate-400'
              }`}
            >
              {group.heading}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  onClick={onCloseMobile}
                  className={({ isActive }: { isActive: boolean }) =>
                    `flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? darkSurface
                          ? 'bg-cyan-500 text-[#091A2B] font-bold shadow-sm'
                          : 'bg-[#0F2942] text-white shadow-sm'
                        : darkSurface
                          ? 'text-slate-200 hover:bg-white/10 hover:text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        item.badge === 'DEMO' || item.badge === 'Đề xuất'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-cyan-500 text-[#091A2B]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Logout Button */}
      {user && onLogout && (
        <div
          className={`p-3.5 border-t ${
            darkSurface ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onCloseMobile?.()
              onLogout()
            }}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              darkSurface
                ? 'bg-white/10 hover:bg-white/15 text-slate-200'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <LogOutIcon className="w-4 h-4" />
            <span>Đăng xuất tài khoản</span>
          </button>
        </div>
      )}
    </div>
  )

  return (
    <>
      {/* Desktop Sticky Account Center Sidebar */}
      <aside
        aria-label="Thanh điều hướng khu vực làm việc"
        className={`hidden lg:flex lg:flex-col lg:w-72 shrink-0 border-r min-h-[calc(100vh-4rem)] ${
          darkSurface ? 'bg-[#0B1F3A] border-slate-800' : 'bg-white border-slate-200/90'
        }`}
      >
        {renderPanelContent(false)}
      </aside>

      {/* Mobile Slide-Over Account Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu Trung tâm tài khoản"
          className="lg:hidden fixed inset-0 z-50 flex"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-80 max-w-[86vw] h-full shadow-2xl overflow-hidden">
            {renderPanelContent(true)}
          </div>
        </div>
      )}
    </>
  )
}
