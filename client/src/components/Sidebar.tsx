import { NavLink } from 'react-router-dom'
import { ReactNode } from 'react'
import Badge from './Badge'
import {
  BarChartIcon,
  BuildingIcon,
  FileTextIcon,
  GridIcon,
  KeyIcon,
  ReceiptIcon,
  SearchIcon,
} from './Icons'

interface SidebarItem {
  label: string
  to?: string
  icon: ReactNode
  planned?: boolean
}

interface SidebarGroup {
  heading: string
  items: SidebarItem[]
}

interface SidebarProps {
  role: string
}

export default function Sidebar({ role }: SidebarProps) {
  const normalized = role.toLowerCase()

  const groups: SidebarGroup[] = [
    {
      heading: 'Tổng quan',
      items: [{ label: 'Bảng điều khiển', to: '/dashboard', icon: <GridIcon className="w-4 h-4" /> }],
    },
  ]

  if (normalized === 'landlord') {
    groups.push(
      {
        heading: 'Tài sản & Phòng',
        items: [
          { label: 'Quản lý khu trọ', to: '/houses', icon: <BuildingIcon className="w-4 h-4" /> },
          { label: 'Tổng quan phòng', to: '/houses/overview', icon: <KeyIcon className="w-4 h-4" /> },
          { label: 'Đăng & quản lý tin', to: '/marketplace', icon: <SearchIcon className="w-4 h-4" /> },
          { label: 'Hộp thư & Tin nhắn', to: '/chat', icon: <FileTextIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Vận hành & Tài chính',
        items: [
          { label: 'Hợp đồng', to: '/contracts', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Điện nước & chỉ số', to: '/utilities', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Hóa đơn & công nợ', to: '/invoices', icon: <ReceiptIcon className="w-4 h-4" /> },
          { label: 'Thanh toán & đối soát', to: '/payments', icon: <ReceiptIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Phân tích',
        items: [
          { label: 'Báo cáo doanh thu', to: '/payments?tab=report', icon: <BarChartIcon className="w-4 h-4" /> },
        ],
      },
    )
  } else if (normalized === 'collaborator') {
    groups.push({
      heading: 'Nguồn phòng cộng tác',
      items: [
        { label: 'Nguồn phòng được giao', to: '/rooms', icon: <KeyIcon className="w-4 h-4" /> },
        { label: 'Đăng & quản lý tin', to: '/marketplace', icon: <SearchIcon className="w-4 h-4" /> },
        { label: 'Hộp thư & Tin nhắn', to: '/chat', icon: <FileTextIcon className="w-4 h-4" /> },
      ],
    })
  } else if (normalized === 'admin') {
    // Administrators only get the moderation workspace (added below); no resident/tenant shortcuts.
  } else {
    groups.push(
      {
        heading: 'Tìm kiếm chỗ ở',
        items: [
          { label: 'Tìm phòng trọ', to: '/tim-phong', icon: <SearchIcon className="w-4 h-4" /> },
          { label: 'Bài đăng & đã lưu', to: '/marketplace', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Hộp thư & Tin nhắn', to: '/chat', icon: <FileTextIcon className="w-4 h-4" /> },
        ],
      },
      {
        heading: 'Không gian cư dân',
        items: [
          {
            label: 'Hợp đồng của tôi',
            to: normalized === 'tenant' ? '/my-contracts' : undefined,
            icon: <FileTextIcon className="w-4 h-4" />,
            planned: normalized !== 'tenant',
          },
          { label: 'Điện nước & chỉ số', to: '/utilities', icon: <FileTextIcon className="w-4 h-4" /> },
          { label: 'Hóa đơn thanh toán', to: '/invoices', icon: <ReceiptIcon className="w-4 h-4" /> },
          { label: 'Lịch sử chuyển khoản', to: '/payments', icon: <ReceiptIcon className="w-4 h-4" /> },
        ],
      },
    )
  }

  // Sprint 12: notifications for everyone, maintenance for landlord/tenant, moderation for admin
  const supportItems: SidebarItem[] = [
    { label: 'Thông báo', to: '/notifications', icon: <FileTextIcon className="w-4 h-4" /> },
  ]
  if (normalized === 'landlord' || normalized === 'tenant') {
    supportItems.push({ label: 'Bảo trì & sự cố', to: '/maintenance', icon: <KeyIcon className="w-4 h-4" /> })
  }
  if (normalized === 'admin') {
    supportItems.push({ label: 'Hàng đợi kiểm duyệt', to: '/admin/moderation', icon: <BarChartIcon className="w-4 h-4" /> })
  }
  groups.push({ heading: 'Hỗ trợ & vận hành', items: supportItems })

  return (
    <aside
      aria-label="Thanh điều hướng khu vực làm việc"
      className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200/90 min-h-[calc(100vh-4rem)] px-3.5 py-5"
    >
      <nav className="space-y-5 flex-1">
        {groups.map((group) => (
          <div key={group.heading}>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.heading}
            </p>
            <div className="space-y-1">
              {group.items.map((item) =>
                item.planned || !item.to ? (
                  <div
                    key={item.label}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-sm text-slate-400 cursor-not-allowed select-none"
                    title="Chức năng đang phát triển theo Sprint Backlog"
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    <Badge label="Planned" variant="neutral" />
                  </div>
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    className={({ isActive }: { isActive: boolean }) =>
                      `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-[#0F2942] text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </NavLink>
                ),
              )}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  )
}
