import { ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import Header from './Header'
import Footer from './Footer'
import Sidebar from './Sidebar'
import { ChevronRightIcon, UsersIcon } from './Icons'
import { useAuth } from '../services/authContext'
import { AccountRole, normalizeFrontendRoles, ROLE_META } from '../services/accountCenterApi'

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
  const auth = useAuth()
  const user = auth?.user ?? null
  const logout = auth?.logout

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const authorizedRoles: AccountRole[] =
    auth?.authorizedRoles && auth.authorizedRoles.length > 0
      ? auth.authorizedRoles
      : normalizeFrontendRoles(user?.roles)

  const activeRoleKey: AccountRole | null = user
    ? auth?.activeRole && authorizedRoles.includes(auth.activeRole)
      ? auth.activeRole
      : authorizedRoles[0] || 'SEEKER'
    : null

  const displayRole = activeRoleKey ? activeRoleKey.toLowerCase() : role
  const hasSidebar = showSidebar ?? (Boolean(user) && displayRole !== 'guest')

  useEffect(() => {
    if (!user || !hasSidebar) {
      setUnreadCount(0)
      return
    }
    let mounted = true
    axios
      .get<{ data?: { unreadCount?: number; items?: Array<{ readAt: string | null }> } }>(
        '/api/v1/ops/notifications'
      )
      .then((res) => {
        if (!mounted) return
        const payload = res.data?.data
        if (typeof payload?.unreadCount === 'number') {
          setUnreadCount(payload.unreadCount)
        } else if (Array.isArray(payload?.items)) {
          setUnreadCount(payload.items.filter((n) => !n.readAt).length)
        }
      })
      .catch(() => {
        // silent fallback if offline
      })
    return () => {
      mounted = false
    }
  }, [user, hasSidebar])

  const handleLogout = async () => {
    if (logout) await logout()
    window.location.href = '/'
  }

  const roleLabel = activeRoleKey ? ROLE_META[activeRoleKey]?.shortLabel : undefined

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        role={displayRole as any}
        onLogout={user ? handleLogout : undefined}
        userEmail={user?.email}
        userFullName={user?.fullName}
        userAvatarUrl={user?.avatarUrl}
        roleLabel={roleLabel}
        unreadNotifications={unreadCount}
        hasAccountSidebar={hasSidebar}
        onOpenAccountDrawer={() => setMobileDrawerOpen(true)}
      />

      <div className="flex-1 flex">
        {hasSidebar && (
          <Sidebar
            role={displayRole}
            user={user}
            authorizedRoles={authorizedRoles}
            activeRole={activeRoleKey || undefined}
            onSwitchRole={auth?.setActiveRole}
            unreadNotifications={unreadCount}
            darkSurface={Boolean(auth?.accountDarkSurface)}
            onToggleDarkSurface={auth?.toggleAccountDarkSurface}
            onLogout={handleLogout}
            mobileOpen={mobileDrawerOpen}
            onCloseMobile={() => setMobileDrawerOpen(false)}
          />
        )}

        <main className="flex-1 min-w-0">
          {/* Mobile Account Center Bar + Breadcrumbs */}
          {(hasSidebar || (breadcrumbs && breadcrumbs.length > 0)) && (
            <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                {hasSidebar && (
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(true)}
                    className="lg:hidden inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#0F2942]"
                  >
                    <UsersIcon className="w-3.5 h-3.5" />
                    <span>Menu tài khoản</span>
                  </button>
                )}

                {breadcrumbs && breadcrumbs.length > 0 && (
                  <nav aria-label="Breadcrumb" className="min-w-0">
                    <ol className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500">
                      {breadcrumbs.map((bc, idx) => (
                        <li key={bc.label} className="flex items-center gap-1.5">
                          {idx > 0 && <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400" />}
                          {bc.to ? (
                            <Link to={bc.to} className="hover:text-cyan-700 font-medium">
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
              </div>

              {hasSidebar && activeRoleKey && (
                <span className="text-[11px] font-semibold text-slate-500">
                  Vai trò đang dùng: <strong className="text-[#0F2942]">{ROLE_META[activeRoleKey]?.shortLabel}</strong>
                </span>
              )}
            </div>
          )}

          {children}
        </main>
      </div>

      <Footer />
    </div>
  )
}
