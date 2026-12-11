import { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import Sidebar from './Sidebar'
import { ChevronRightIcon } from './Icons'
import { useAuth } from '../services/authContext'

export interface BreadcrumbItem {
  label: string
  to?: string
}

interface LayoutProps {
  children: ReactNode
  role?: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
  showSidebar?: boolean
  breadcrumbs?: BreadcrumbItem[]
}

export default function Layout({
  children,
  role = 'guest',
  showSidebar,
  breadcrumbs,
}: LayoutProps) {
  const { user, logout } = useAuth()
  // `roles` may arrive as an array or a comma-separated string; normalise so role checks never read characters.
  const rawRoles = user?.roles as unknown
  const roles: string[] = Array.isArray(rawRoles)
    ? (rawRoles as string[])
    : typeof rawRoles === 'string'
      ? rawRoles.split(',').map((r) => r.trim()).filter(Boolean)
      : []
  const displayRole = roles.includes('LANDLORD')
    ? 'landlord'
    : roles.includes('ADMIN')
      ? 'admin'
      : roles.includes('COLLABORATOR')
        ? 'collaborator'
        : roles[0]?.toLowerCase() || role
  const hasSidebar = showSidebar ?? (Boolean(user) && displayRole !== 'guest')

  const handleLogout = async () => {
    await logout()
    window.location.href = '/'
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        role={displayRole as any}
        onLogout={handleLogout}
        userEmail={user?.email}
      />

      <div className="flex-1 flex">
        {hasSidebar && <Sidebar role={displayRole} />}

        <main className="flex-1 min-w-0">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav
              aria-label="Breadcrumb"
              className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-2.5"
            >
              <ol className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500">
                {breadcrumbs.map((bc, idx) => (
                  <li key={bc.label} className="flex items-center gap-1.5">
                    {idx > 0 && <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400" />}
                    {bc.to ? (
                      <Link to={bc.to} className="hover:text-teal-700 font-medium">
                        {bc.label}
                      </Link>
                    ) : (
                      <span className="text-slate-800 font-semibold">{bc.label}</span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {children}
        </main>
      </div>

      <Footer />
    </div>
  )
}
