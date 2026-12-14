import { useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../services/authContext'
import { AccountRole, normalizeFrontendRoles, ROLE_META } from '../services/accountCenterApi'
import Layout from './Layout'
import Card from './Card'
import Badge from './Badge'
import Spinner from './Spinner'

export function ProtectedRoute({
  children,
  requiredRole,
}: {
  children: React.ReactNode
  requiredRole?: string | string[]
}) {
  const auth = useAuth()
  const { user, loading } = auth

  const userRoles: AccountRole[] =
    auth.authorizedRoles && auth.authorizedRoles.length > 0
      ? auth.authorizedRoles
      : normalizeFrontendRoles(user?.roles)

  const requiredList: AccountRole[] = requiredRole
    ? normalizeFrontendRoles(Array.isArray(requiredRole) ? requiredRole : [requiredRole])
    : []

  const matchingRole =
    requiredList.length === 0
      ? null
      : requiredList.find((r) => userRoles.includes(r)) ?? null

  // When a multi-role user navigates directly to a route belonging to another one of their authorized roles,
  // switch their active role context automatically so the Sidebar & breadcrumbs match seamlessly.
  useEffect(() => {
    if (
      matchingRole &&
      auth.activeRole &&
      !requiredList.includes(auth.activeRole) &&
      typeof auth.setActiveRole === 'function'
    ) {
      auth.setActiveRole(matchingRole)
    }
  }, [matchingRole, requiredList, auth])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner />
      </div>
    )
  }

  // GUEST cannot enter any Account Center route
  if (!user) return <Navigate to="/login" replace />

  // Logged-in user lacks required backend role -> explicit 403 Access Denied screen
  if (requiredList.length > 0 && !matchingRole) {
    const requiredLabels = requiredList.map((r) => ROLE_META[r]?.shortLabel || r).join(' hoặc ')
    const currentLabels = userRoles.map((r) => ROLE_META[r]?.shortLabel || r).join(', ') || 'Chưa xác định'

    return (
      <Layout breadcrumbs={[{ label: 'Trung tâm tài khoản', to: '/dashboard' }, { label: 'Hạn chế quyền truy cập' }]}>
        <section className="p-4 sm:p-6 lg:p-10 max-w-2xl mx-auto">
          <Card className="!p-6 sm:!p-8 border-rose-200">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge label="403 · Không đủ quyền truy cập" variant="error" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                Tài khoản của bạn không có quyền mở chức năng này
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Trang này yêu cầu vai trò <strong className="text-slate-900">{requiredLabels}</strong> được xác thực từ hệ thống.
                Tài khoản hiện tại của bạn đang có vai trò: <strong className="text-slate-900">{currentLabels}</strong>.
              </p>
              <div className="pt-2 flex flex-wrap gap-2.5">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white px-4 py-2.5 text-sm font-semibold transition-colors"
                >
                  Về Bảng điều khiển của tôi
                </Link>
                <Link
                  to="/account/support"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-4 py-2.5 text-sm font-semibold transition-colors"
                >
                  Liên hệ hỗ trợ cấp quyền
                </Link>
              </div>
            </div>
          </Card>
        </section>
      </Layout>
    )
  }

  return <>{children}</>
}
