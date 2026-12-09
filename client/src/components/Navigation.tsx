interface NavItem {
  label: string
  href?: string
  onClick?: () => void
  icon?: string
}

interface NavigationProps {
  role: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
  mobile?: boolean
  className?: string
  onNavigate?: () => void
  onLogout?: () => void
}

const NAV_ITEMS: Record<string, (onLogout?: () => void) => NavItem[]> = {
  guest: () => [
    { label: 'Trang chủ', href: '/' },
    { label: 'Tìm phòng', href: '/search', icon: '🔍' },
    { label: 'Đăng nhập', href: '/login', icon: '👤' },
  ],
  landlord: (onLogout) => [
    { label: 'Bảng điều khiển', href: '/dashboard', icon: '📊' },
    { label: 'Khu trọ', href: '/houses', icon: '🏠' },
    { label: 'Hợp đồng', href: '/contracts', icon: '📄' },
    { label: 'Hóa đơn', href: '/invoices', icon: '💰' },
    { label: 'Đăng xuất', onClick: onLogout, icon: '🚪' },
  ],
  tenant: (onLogout) => [
    { label: 'Hợp đồng', href: '/my-contract', icon: '📄' },
    { label: 'Hóa đơn', href: '/my-invoices', icon: '💰' },
    { label: 'Yêu cầu', href: '/requests', icon: '🔧' },
    { label: 'Đăng xuất', onClick: onLogout, icon: '🚪' },
  ],
  seeker: (onLogout) => [
    { label: 'Tìm phòng', href: '/search', icon: '🔍' },
    { label: 'Yêu thích', href: '/favorites', icon: '❤️' },
    { label: 'Tin nhắn', href: '/messages', icon: '💬' },
    { label: 'Đăng xuất', onClick: onLogout, icon: '🚪' },
  ],
  collaborator: (onLogout) => [
    { label: 'Nguồn phòng được giao', href: '/rooms', icon: '🏠' },
    { label: 'Bài đăng', href: '/posts', icon: '📝' },
    { label: 'Đăng xuất', onClick: onLogout, icon: '🚪' },
  ],
  admin: (onLogout) => [
    { label: 'Quản trị', href: '/admin', icon: '⚙️' },
    { label: 'Người dùng', href: '/admin/users', icon: '👥' },
    { label: 'Báo cáo', href: '/admin/reports', icon: '📊' },
    { label: 'Đăng xuất', onClick: onLogout, icon: '🚪' },
  ],
}

export default function Navigation({ role, mobile, className = '', onNavigate, onLogout }: NavigationProps) {
  const getItems = NAV_ITEMS[role] || NAV_ITEMS.guest
  const items = getItems(onLogout)

  if (mobile) {
    return (
      <nav className="flex flex-col gap-1">
        {items.map((item, i) => (
          <button
            key={i}
            onClick={() => {
              if (item.onClick) {
                item.onClick()
              } else if (item.href) {
                window.location.href = item.href
              }
              onNavigate?.()
            }}
            className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-100 transition-colors text-left w-full"
          >
            {item.icon && <span className="text-xl">{item.icon}</span>}
            <span className="font-medium">{item.label}</span>
          </button>
        ))}
      </nav>
    )
  }

  return (
    <nav className={`flex items-center gap-1 ${className}`}>
      {items.map((item, i) => (
        <button
          key={i}
          onClick={() => {
            if (item.onClick) {
              item.onClick()
            } else if (item.href) {
              window.location.href = item.href
            }
          }}
          className="px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors text-sm font-medium text-gray-700 hover:text-primary-700"
        >
          {item.label}
        </button>
      ))}
    </nav>
  )
}
