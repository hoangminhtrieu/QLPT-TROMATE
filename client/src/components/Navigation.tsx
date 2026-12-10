import { NavLink } from 'react-router-dom'

export type NavRole = 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'

interface NavigationProps {
  role: NavRole
  mobile?: boolean
  className?: string
  onNavigate?: () => void
  onLogout?: () => void
}

const guestLinks = [
  { label: 'Trang chủ', to: '/' },
  { label: 'Đăng nhập', to: '/login' },
  { label: 'Đăng ký', to: '/signup' },
]
const dashboardLink = { label: 'Bảng điều khiển', to: '/dashboard' }
const houseLink = { label: 'Khu trọ', to: '/houses' }
const assignedRoomsLink = { label: 'Nguồn phòng được giao', to: '/rooms' }

export default function Navigation({ role, mobile, className = '', onNavigate, onLogout }: NavigationProps) {
  const links = role === 'guest' ? guestLinks : [dashboardLink]
  if (role === 'landlord') links.push(houseLink)
  if (role === 'collaborator') links.push(assignedRoomsLink)
  const itemStyle = mobile
    ? 'rounded-lg px-4 py-3 text-left font-medium hover:bg-gray-100'
    : 'rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100'

  return (
    <nav aria-label="Điều hướng chính" className={mobile ? 'flex flex-col gap-1' : 'flex items-center gap-1 ' + className}>
      {links.map(({ label, to }) => (
        <NavLink key={to} className={itemStyle} to={to} end onClick={onNavigate}>{label}</NavLink>
      ))}
      {role !== 'guest' && onLogout && (
        <button type="button" className={itemStyle} onClick={() => { onNavigate?.(); onLogout() }}>
          Đăng xuất
        </button>
      )}
    </nav>
  )
}
