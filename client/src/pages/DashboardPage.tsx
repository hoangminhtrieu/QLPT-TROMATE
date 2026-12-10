import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import Skeleton from '../components/Skeleton'
import ErrorMessage from '../components/ErrorMessage'
import Spinner from '../components/Spinner'
import {
  BarChartIcon,
  BoltIcon,
  BuildingIcon,
  FileTextIcon,
  KeyIcon,
  LogOutIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../components/Icons'
import { useAuth } from '../services/authContext'

interface HouseOverviewStats {
  totals: { total: number; available: number; occupied: number; maintenance: number }
  houses: { id: number; name: string; status: string }[]
}

interface InvoiceStats {
  totalBilled: number
  totalPaid: number
  totalUnpaid: number
}

const PLANNED_MODULES = [
  { icon: BarChartIcon, label: 'Marketplace & Đăng tin', desc: 'Đồng bộ phòng trống thành tin đăng công khai và TrueRent.', sprint: 'Sprint 09' },
  { icon: SearchIcon, label: 'Tìm kiếm & Bản đồ', desc: 'Tìm phòng theo vị trí bản đồ và nhắn tin trực tiếp với chủ trọ.', sprint: 'Sprint 11' },
]

export default function DashboardPage() {
  const { user, loading, logout, error } = useAuth()
  const navigate = useNavigate()
  const [kpiLoading, setKpiLoading] = useState(false)
  const [overview, setOverview] = useState<HouseOverviewStats | null>(null)
  const [invoiceStats, setInvoiceStats] = useState<InvoiceStats | null>(null)

  const roleList = Array.isArray(user?.roles)
    ? user.roles
    : typeof (user?.roles as unknown) === 'string'
      ? String(user?.roles).split(',').map((r) => r.trim()).filter(Boolean)
      : []
  const isLandlord = roleList.includes('LANDLORD')
  const isTenant = roleList.includes('TENANT')
  const isCollaborator = roleList.includes('COLLABORATOR')
  const role = isLandlord ? 'landlord' : roleList[0]?.toLowerCase() || 'guest'

  useEffect(() => {
    if (!isLandlord) return
    const controller = new AbortController()
    setKpiLoading(true)
    Promise.allSettled([
      axios.get<{ data: HouseOverviewStats }>('/api/v1/houses/overview', { signal: controller.signal }),
      axios.get<{ data: { stats: InvoiceStats } }>('/api/v1/invoices/owner', { params: { limit: 1 }, signal: controller.signal }),
    ])
      .then(([ovRes, invRes]) => {
        if (controller.signal.aborted) return
        if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data.data)
        if (invRes.status === 'fulfilled') setInvoiceStats(invRes.value.data.data.stats)
      })
      .finally(() => {
        if (!controller.signal.aborted) setKpiLoading(false)
      })
    return () => controller.abort()
  }, [isLandlord])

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
        <div className="flex items-center justify-center min-h-[60vh]">
          <Spinner size="lg" />
        </div>
      </Layout>
    )
  }

  const landlordModules = [
    { icon: BuildingIcon, title: 'Quản lý khu trọ', desc: 'Thêm, sửa khu trọ, cấu hình ngân hàng, điện nước, phí dịch vụ & CTV.', to: '/houses' },
    { icon: KeyIcon, title: 'Tổng quan phòng', desc: 'Theo dõi số phòng trống, đang thuê, bảo trì theo từng cơ sở.', to: '/houses/overview' },
    { icon: FileTextIcon, title: 'Hợp đồng & cư dân', desc: 'Lập nháp, kích hoạt, gia hạn, bàn giao, quản lý cọc & hồ sơ.', to: '/contracts' },
    { icon: BoltIcon, title: 'Điện nước & chỉ số', desc: 'Tạo đồng hồ, chốt chỉ số tự nạp kỳ trước, reset và phụ phí.', to: '/utilities' },
    { icon: ReceiptIcon, title: 'Hóa đơn & công nợ', desc: 'Xem trước, lập nháp, phát hành bất biến, thay thế và chia sẻ.', to: '/invoices' },
    { icon: BarChartIcon, title: 'Thanh toán & VietQR', desc: 'Đối soát chuyển khoản, ghi thu từng phần, nhắc nợ và báo cáo doanh thu.', to: '/payments' },
    { icon: KeyIcon, title: 'Marketplace & tin đăng', desc: 'Tạo bài cho thuê từ phòng trống, xuất bản, ẩn/đóng và xem bài đã lưu.', to: '/marketplace' },
    { icon: FileTextIcon, title: 'Hộp thư & Tin nhắn', desc: 'Trao đổi realtime với người tìm trọ theo từng bài đăng, báo cáo & chặn spam.', to: '/chat' },
  ]

  const tenantModules = [
    { icon: FileTextIcon, title: 'Hợp đồng của tôi', desc: 'Xem điều khoản hợp đồng, tiền cọc và gửi yêu cầu quyền riêng tư.', to: '/my-contracts' },
    { icon: BoltIcon, title: 'Điện nước & chỉ số', desc: 'Theo dõi minh bạch chỉ số cũ→mới, đơn giá và công thức tính.', to: '/utilities' },
    { icon: ReceiptIcon, title: 'Hóa đơn thanh toán', desc: 'Xem hóa đơn đã phát hành, chi tiết từng khoản và lịch sử thay thế.', to: '/invoices' },
    { icon: KeyIcon, title: 'Marketplace & bài đã lưu', desc: 'Tìm phòng, đăng tìm ở ghép, review phòng trọ và quản lý bài đã lưu.', to: '/marketplace' },
  ]

  return (
    <Layout role={role as any} breadcrumbs={[{ label: 'Bảng điều khiển' }]}>
      <section className="py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-8">
          {error && <ErrorMessage message={error} />}

          {/* Welcome Header Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-[#0B1F3A] via-[#0F2942] to-[#134263] text-white p-6 sm:p-8 shadow-lg">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Badge label={roleList.join(' · ') || 'Guest'} variant="cyan" />
                  <Badge label={user?.status || 'ACTIVE'} variant="success" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Xin chào, {user?.fullName || 'Bạn'}
                </h1>
                <p className="text-sm text-slate-300">
                  Tài khoản: <span className="font-medium text-white">{user?.email}</span> · Mã #{user?.id}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {isLandlord && (
                  <Button
                    onClick={() => navigate('/houses')}
                    className="!bg-cyan-500 hover:!bg-cyan-400 !text-[#091A2B] font-bold"
                  >
                    Quản lý khu trọ
                  </Button>
                )}
                {isCollaborator && (
                  <Button
                    onClick={() => navigate('/rooms')}
                    className="!bg-cyan-500 hover:!bg-cyan-400 !text-[#091A2B] font-bold"
                  >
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
            </div>
          </div>

          {/* Landlord Real MySQL KPIs */}
          {isLandlord && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                  Số liệu thực tế từ hệ thống
                </h2>
                <span className="text-xs text-slate-400">Dữ liệu đồng bộ trực tiếp từ MySQL</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Khu trọ / Phòng</p>
                  {kpiLoading ? (
                    <div className="mt-2"><Skeleton height={32} width="60%" /></div>
                  ) : (
                    <>
                      <p className="text-2xl font-bold text-[#0F2942] mt-1">
                        {overview?.houses.length ?? 0} khu · {overview?.totals.total ?? 0} phòng
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {overview?.totals.maintenance ?? 0} phòng đang bảo trì
                      </p>
                    </>
                  )}
                </Card>

                <Card className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tình trạng phòng</p>
                  {kpiLoading ? (
                    <div className="mt-2"><Skeleton height={32} width="65%" /></div>
                  ) : (
                    <>
                      <p className="text-2xl font-bold text-cyan-700 mt-1">
                        {overview?.totals.occupied ?? 0} đang thuê
                      </p>
                      <p className="text-xs text-emerald-700 font-medium mt-1">
                        {overview?.totals.available ?? 0} phòng còn trống
                      </p>
                    </>
                  )}
                </Card>

                <Card className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tổng phải thu</p>
                  {kpiLoading ? (
                    <div className="mt-2"><Skeleton height={32} width="70%" /></div>
                  ) : (
                    <>
                      <p className="text-2xl font-bold text-slate-900 mt-1">
                        {(invoiceStats?.totalBilled ?? 0).toLocaleString('vi-VN')} đ
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Hóa đơn ISSUED & PAID</p>
                    </>
                  )}
                </Card>

                <Card className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Công nợ chưa thu</p>
                  {kpiLoading ? (
                    <div className="mt-2"><Skeleton height={32} width="70%" /></div>
                  ) : (
                    <>
                      <p className="text-2xl font-bold text-amber-700 mt-1">
                        {(invoiceStats?.totalUnpaid ?? 0).toLocaleString('vi-VN')} đ
                      </p>
                      <p className="text-xs text-emerald-700 mt-1">
                        Đã thu: {(invoiceStats?.totalPaid ?? 0).toLocaleString('vi-VN')} đ
                      </p>
                    </>
                  )}
                </Card>
              </div>
            </div>
          )}

          {/* Live Implemented Modules */}
          {(isLandlord || isTenant || isCollaborator) && (
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-4">
                Phân hệ đã hoạt động
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {isLandlord &&
                  landlordModules.map((mod) => {
                    const Icon = mod.icon
                    return (
                      <Card key={mod.to} hover onClick={() => navigate(mod.to)} className="cursor-pointer !p-5">
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                            <Icon className="w-5 h-5" />
                          </div>
                          <Badge label="Hoạt động" variant="success" />
                        </div>
                        <h3 className="font-semibold text-slate-900 mb-1">{mod.title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                      </Card>
                    )
                  })}

                {!isLandlord && isTenant &&
                  tenantModules.map((mod) => {
                    const Icon = mod.icon
                    return (
                      <Card key={mod.to} hover onClick={() => navigate(mod.to)} className="cursor-pointer !p-5">
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                            <Icon className="w-5 h-5" />
                          </div>
                          <Badge label="Hoạt động" variant="success" />
                        </div>
                        <h3 className="font-semibold text-slate-900 mb-1">{mod.title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                      </Card>
                    )
                  })}

                {isCollaborator && (
                  <Card hover onClick={() => navigate('/rooms')} className="cursor-pointer !p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                        <KeyIcon className="w-5 h-5" />
                      </div>
                      <Badge label="Hoạt động" variant="success" />
                    </div>
                    <h3 className="font-semibold text-slate-900 mb-1">Nguồn phòng được giao</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Xem danh sách phòng còn trống tại các khu trọ được chủ trọ cấp quyền.
                    </p>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* Planned Roadmap Modules (Honest Status) */}
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <h2 className="text-lg font-bold text-slate-900">Phân hệ đang phát triển</h2>
              <Badge label="Theo Sprint Backlog" variant="neutral" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {PLANNED_MODULES.map((item) => {
                const Icon = item.icon
                return (
                  <Card key={item.label} muted className="!p-5 opacity-85">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-200/80 text-slate-600 flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <Badge label={item.sprint} variant="warning" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-800 mb-1">{item.label}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                  </Card>
                )
              })}
            </div>
          </div>

          {/* Security Footer Note */}
          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
            <ShieldCheckIcon className="w-4 h-4 text-cyan-700 flex-shrink-0" />
            <span>Mọi số liệu và thao tác đều kiểm tra quyền sở hữu tài sản trực tiếp trên máy chủ.</span>
          </div>
        </div>
      </section>
    </Layout>
  )
}
