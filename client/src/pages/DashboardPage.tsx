import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import Spinner from '../components/Spinner'
import {
  BarChartIcon,
  BuildingIcon,
  KeyIcon,
  LogOutIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../components/Icons'
import { useAuth } from '../services/authContext'

const PLANNED_MODULES = [
  { icon: ReceiptIcon, label: 'Hóa đơn & VietQR', sprint: 'Sprint 07–08' },
  { icon: BarChartIcon, label: 'Báo cáo doanh thu', sprint: 'Sprint 07' },
  { icon: SearchIcon, label: 'Tìm kiếm & Bản đồ', sprint: 'Sprint 11' },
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
      <Layout role="guest" showSidebar={false}>
        <div className="flex items-center justify-center min-h-screen">
          <Spinner />
        </div>
      </Layout>
    )
  }

  const isLandlord = user?.roles.includes('LANDLORD')
  const isCollaborator = user?.roles.includes('COLLABORATOR')
  const role = isLandlord ? 'landlord' : user?.roles?.[0]?.toLowerCase() || 'guest'

  return (
    <Layout role={role as any} breadcrumbs={[{ label: 'Bảng điều khiển' }]}>
      <section className="py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-8">
          {error && <ErrorMessage message={error} />}

          {/* Account & Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 mb-1">
                    Xin chào, {user?.fullName || 'Bạn'}
                  </h1>
                  <p className="text-sm text-slate-600">
                    Email: <span className="font-medium text-slate-800">{user?.email}</span>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                  <ShieldCheckIcon className="w-3.5 h-3.5" />
                  {user?.roles?.join(', ') || 'Guest'}
                </span>
              </div>

              <div className="flex flex-wrap gap-3">
                {isLandlord && (
                  <>
                    <Button onClick={() => navigate('/houses')}>
                      Quản lý khu trọ
                    </Button>
                    <Button variant="secondary" onClick={() => navigate('/houses/overview')}>
                      Tổng quan phòng
                    </Button>
                    <Button variant="secondary" onClick={() => navigate('/contracts')}>Quản lý hợp đồng</Button>
                  </>
                )}
                {user?.roles.includes('TENANT') && (
                  <Button variant="secondary" onClick={() => navigate('/my-contracts')}>Hợp đồng của tôi</Button>
                )}
                {isCollaborator && (
                  <Button onClick={() => navigate('/rooms')}>
                    Nguồn phòng được giao
                  </Button>
                )}
                <Button variant="secondary" onClick={handleLogout}>
                  <span className="inline-flex items-center gap-1.5">
                    <LogOutIcon className="w-4 h-4" />
                    Đăng xuất
                  </span>
                </Button>
              </div>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Thông tin tài khoản
              </h2>
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Mã người dùng</dt>
                  <dd className="font-mono text-xs text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                    #{user?.id}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Trạng thái</dt>
                  <dd className="badge-success">{user?.status}</dd>
                </div>
              </dl>
            </Card>
          </div>

          {/* Implemented Modules */}
          {(isLandlord || isCollaborator) && (
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-4">
                Chức năng đã sẵn sàng
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {isLandlord && (
                  <>
                    <Card
                      hover
                      onClick={() => navigate('/houses')}
                      className="cursor-pointer border-teal-200"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                          <BuildingIcon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Hoạt động
                        </span>
                      </div>
                      <h3 className="font-semibold text-slate-900 mb-1">Quản lý khu trọ</h3>
                      <p className="text-xs text-slate-600">
                        Thêm, sửa, cấu hình điện nước, phí dịch vụ, ngân hàng & phân quyền CTV.
                      </p>
                    </Card>

                    <Card
                      hover
                      onClick={() => navigate('/houses/overview')}
                      className="cursor-pointer border-teal-200"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                          <KeyIcon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Hoạt động
                        </span>
                      </div>
                      <h3 className="font-semibold text-slate-900 mb-1">Tổng quan khu trọ</h3>
                      <p className="text-xs text-slate-600">
                        Theo dõi danh sách phòng và trạng thái theo từng cơ sở.
                      </p>
                    </Card>
                  </>
                )}

                {isCollaborator && (
                  <Card
                    hover
                    onClick={() => navigate('/rooms')}
                    className="cursor-pointer border-teal-200"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                        <KeyIcon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Hoạt động
                      </span>
                    </div>
                    <h3 className="font-semibold text-slate-900 mb-1">Nguồn phòng được giao</h3>
                    <p className="text-xs text-slate-600">
                      Xem danh sách phòng thuộc các khu trọ bạn được chủ trọ cấp phép.
                    </p>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* Planned Modules */}
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Phân hệ đang phát triển (Lộ trình tiếp theo)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PLANNED_MODULES.map((feature) => {
                const Icon = feature.icon
                return (
                  <Card key={feature.label} className="opacity-75 bg-slate-50">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                        {feature.sprint}
                      </span>
                    </div>
                    <h3 className="font-semibold text-slate-800 text-sm mb-1">{feature.label}</h3>
                    <p className="text-xs text-slate-500">Đang phát triển</p>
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
