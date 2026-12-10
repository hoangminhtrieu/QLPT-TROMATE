import { NavLink } from 'react-router-dom'
import { ReactNode } from 'react'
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

interface SidebarProps {
  role: string
}

export default function Sidebar({ role }: SidebarProps) {
  const normalized = role.toLowerCase()

  const items: SidebarItem[] = [
    { label: 'Tổng quan', to: '/dashboard', icon: <GridIcon className="w-4 h-4" /> },
  ]

  if (normalized === 'landlord') {
    items.push(
      { label: 'Quản lý khu trọ', to: '/houses', icon: <BuildingIcon className="w-4 h-4" /> },
      { label: 'Tổng quan phòng', to: '/houses/overview', icon: <KeyIcon className="w-4 h-4" /> },
      { label: 'Điện nước & chỉ số', to: '/utilities', icon: <FileTextIcon className="w-4 h-4" /> },
      { label: 'Hợp đồng', to: '/contracts', icon: <FileTextIcon className="w-4 h-4" /> },
      { label: 'Hóa đơn & công nợ', to: '/invoices', icon: <ReceiptIcon className="w-4 h-4" /> },
      { label: 'Báo cáo doanh thu', icon: <BarChartIcon className="w-4 h-4" />, planned: true },
    )
  } else if (normalized === 'collaborator') {
    items.push(
      { label: 'Nguồn phòng được giao', to: '/rooms', icon: <KeyIcon className="w-4 h-4" /> },
    )
  } else {
    items.push(
      { label: 'Tìm phòng trọ', icon: <SearchIcon className="w-4 h-4" />, planned: true },
      { label: 'Hợp đồng của tôi', to: normalized === 'tenant' ? '/my-contracts' : undefined, icon: <FileTextIcon className="w-4 h-4" /> },
      { label: 'Điện nước & chỉ số', to: '/utilities', icon: <FileTextIcon className="w-4 h-4" /> },
      { label: 'Hóa đơn thanh toán', to: '/invoices', icon: <ReceiptIcon className="w-4 h-4" /> },
    )
  }

  return (
    <aside
      aria-label="Thanh điều hướng khu vực làm việc"
      className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 min-h-[calc(100vh-4rem)] px-3 py-5"
    >
      <div className="px-3 mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Không gian làm việc
        </p>
      </div>
      <nav className="space-y-1 flex-1">
        {items.map((item) =>
          item.planned || !item.to ? (
            <div
              key={item.label}
              className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm text-slate-400 cursor-not-allowed select-none"
              title="Chức năng đang phát triển theo Sprint Backlog"
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                Planned
              </span>
            </div>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 border border-teal-200'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ),
        )}
      </nav>
    </aside>
  )
}
