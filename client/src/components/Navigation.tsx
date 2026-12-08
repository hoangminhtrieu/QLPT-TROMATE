interface NavItem {
  label: string
  href: string
  icon?: string
}

interface NavigationProps {
  role: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
  mobile?: boolean
  className?: string
  onNavigate?: () => void
}

const NAV_ITEMS: Record<string, NavItem[]> = {
  guest: [
    { label: 'Trang chủ', href: '/' },
    { label: 'Tìm phòng', href: '/search', icon: '🔍' },
    { label: 'Đăng nhập', href: '/login', icon: '👤' },
  ],
  landlord: [
    { label: 'Bảng điều khiển', href: '/dashboard', icon: '📊' },
    { label: 'Khu trọ', href: '/houses', icon: '🏠' },
    { label: 'Hợp đồng', href: '/contracts', icon: '📄' },
    { label: 'Hóa đơn', href: '/invoices', icon: '💰' },
  ],
  tenant: [
    { label: 'Hợp đồng', href: '/my-contract', icon: '📄' },
    { label: 'Hóa đơn', href: '/my-invoices', icon: '💰' },
    { label: 'Yêu cầu', href: '/requests', icon: '🔧' },
  ],
  seeker: [
    { label: 'Tìm phòng', href: '/search', icon: '🔍' },
    { label: 'Yêu thích', href: '/favorites', icon: '❤️' },
    { label: 'Tin nhắn', href: '/messages', icon: '💬' },
  ],
  collaborator: [
    { label: 'Phòng trống', href: '/rooms', icon: '🏠' },
    { label: 'Bài đăng', href: '/posts', icon: '📝' },
  ],
  admin: [
    { label: 'Quản trị', href: '/admin', icon: '⚙️' },
    { label: 'Người dùng', href: '/admin/users', icon: '👥' },
    { label: 'Báo cáo', href: '/admin/reports', icon: '📊' },
  ],
}

export default function Navigation({ role, mobile, className = '', onNavigate }: NavigationProps) {
  const items = NAV_ITEMS[role] || NAV_ITEMS.guest

  if (mobile) {
    return (
      <nav className="flex flex-col gap-1">
        {items.map(item => (
          <a
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-100 transition-colors"
          >
            {item.icon && <span className="text-xl">{item.icon}</span>}
            <span className="font-medium">{item.label}</span>
          </a>
        ))}
      </nav>
    )
  }

  return (
    <nav className={`flex items-center gap-1 ${className}`}>
      {items.map(item => (
        <a
          key={item.href}
          href={item.href}
          className="px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors text-sm font-medium text-gray-700 hover:text-primary-700"
        >
          {item.label}
        </a>
      ))}
    </nav>
  )
}
