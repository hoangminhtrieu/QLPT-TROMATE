import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import Spinner from '../components/Spinner'
import { useAuth } from '../services/authContext'

const COMING_SOON_FEATURES = [
  { icon: '🏠', label: 'Quản lý khu trọ', href: '/houses' },
  { icon: '📄', label: 'Hợp đồng', href: '/contracts' },
  { icon: '💰', label: 'Hóa đơn', href: '/invoices' },
  { icon: '📊', label: 'Báo cáo', href: '/reports' },
]

export default function DashboardPage() {
  const { user, loading, logout, error } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/')
    } catch {
      // Error handled by context
    }
  }

  if (loading) {
    return (
      <Layout role="guest">
        <div className="flex items-center justify-center min-h-screen">
          <Spinner />
        </div>
      </Layout>
    )
  }

  const role = user?.roles?.[0]?.toLowerCase() || 'guest'

  return (
    <Layout role={role as any}>
      <section className="section">
        <div className="page-container">
          {error && <ErrorMessage message={error} />}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <Card className="lg:col-span-2">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-3xl font-bold mb-1">
                    Chào, {user?.fullName || 'Bạn'}! 👋
                  </h1>
                  <p className="text-gray-600">
                    Email: <span className="font-medium">{user?.email}</span>
                  </p>
                </div>
              </div>

              <p className="text-gray-600 mb-6">
                Vai trò: <span className="font-medium badge-info">{user?.roles?.join(', ') || 'Guest'}</span>
              </p>

              <Button onClick={handleLogout}>
                Đăng xuất
              </Button>
            </Card>

            <Card className="text-center">
              <div className="text-4xl mb-3">📋</div>
              <h3 className="mb-2">Thông tin tài khoản</h3>
              <dl className="text-sm text-gray-600 space-y-2">
                <div>
                  <dt className="text-gray-500">ID</dt>
                  <dd className="font-mono text-xs">{user?.id}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Trạng thái</dt>
                  <dd className="badge-success">{user?.status}</dd>
                </div>
              </dl>
            </Card>
          </div>

          <div>
            <h2 className="text-xl font-bold mb-4">Các tính năng sắp tới</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {COMING_SOON_FEATURES.map((feature) => {
                const isReady = feature.href === '/houses'
                return (
                  <Card
                    key={feature.href}
                    onClick={isReady ? () => navigate(feature.href) : undefined}
                    className={`text-center ${
                      isReady
                        ? 'cursor-pointer hover:shadow-md transition-shadow border-teal-500'
                        : 'cursor-not-allowed opacity-60 hover:opacity-70'
                    }`}
                  >
                    <div className="text-3xl mb-2">{feature.icon}</div>
                    <h3 className="font-medium mb-2">{feature.label}</h3>
                    <p className="text-xs text-gray-500">
                      {isReady ? 'Sẵn sàng sử dụng →' : 'Đang phát triển'}
                    </p>
                  </Card>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  )
}
