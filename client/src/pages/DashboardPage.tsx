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
  const isAdmin = roleList.includes('ADMIN')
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
    { icon: FileTextIcon, title: 'Lịch hẹn xem phòng', desc: 'Tiếp nhận, xác nhận hoặc từ chối lịch hẹn xem phòng từ khách tìm trọ.', to: '/appointments' },
    { icon: BuildingIcon, title: 'Bảng thông báo khu trọ', desc: 'Đăng thông báo nội quy, ghim tin khẩn cấp gửi đến cư dân đang thuê.', to: '/announcements' },
    { icon: FileTextIcon, title: 'Hộp thư & Tin nhắn', desc: 'Trao đổi trực tiếp với người tìm trọ theo từng bài đăng, báo cáo & chặn tin rác.', to: '/chat' },
    { icon: KeyIcon, title: 'Bảo trì & sự cố', desc: 'Tiếp nhận yêu cầu sửa chữa từ cư dân và cập nhật tiến độ xử lý.', to: '/maintenance' },
  ]

  const tenantModules = [
    { icon: FileTextIcon, title: 'Hợp đồng của tôi', desc: 'Xem điều khoản hợp đồng, tiền cọc và gửi yêu cầu quyền riêng tư.', to: '/my-contracts' },
    { icon: BuildingIcon, title: 'Bảng thông báo khu trọ', desc: 'Xem thông báo nội quy, lịch bảo trì và tin ghim từ chủ khu trọ.', to: '/announcements' },
    { icon: BoltIcon, title: 'Điện nước & chỉ số', desc: 'Theo dõi minh bạch chỉ số cũ→mới, đơn giá và công thức tính.', to: '/utilities' },
    { icon: ReceiptIcon, title: 'Hóa đơn thanh toán', desc: 'Xem hóa đơn đã phát hành, chi tiết từng khoản và thanh toán VietQR.', to: '/invoices' },
    { icon: BarChartIcon, title: 'Lịch sử chuyển khoản', desc: 'Theo dõi thông báo chuyển khoản và trạng thái chủ trọ xác nhận.', to: '/payments' },
    { icon: KeyIcon, title: 'Bảo trì & sự cố', desc: 'Gửi yêu cầu sửa chữa kèm hình ảnh và theo dõi tiến độ khắc phục.', to: '/maintenance' },
    { icon: SearchIcon, title: 'Bài đăng & tin đã lưu', desc: 'Tìm phòng, đăng tìm ở ghép, đánh giá khu trọ và quản lý bài đã lưu.', to: '/marketplace' },
  ]

  const seekerModules = [
    { icon: SearchIcon, title: 'Tìm phòng & Bản đồ', desc: 'Tìm kiếm theo khu vực, bán kính trên bản đồ, khoảng giá và tiện ích.', to: '/tim-phong' },
    { icon: FileTextIcon, title: 'Lịch hẹn xem phòng', desc: 'Đặt lịch hẹn xem phòng trực tiếp trên tin đăng và theo dõi phản hồi chủ trọ.', to: '/appointments' },
    { icon: KeyIcon, title: 'Bài đăng & tin đã lưu', desc: 'Đăng tin tìm người ở ghép và quản lý danh sách phòng đã lưu.', to: '/marketplace' },
    { icon: FileTextIcon, title: 'Hộp thư & Tin nhắn', desc: 'Nhắn tin trực tiếp với chủ trọ và cộng tác viên ngay trên bài đăng.', to: '/chat' },
  ]

  const adminModules = [
    { icon: BarChartIcon, title: 'Hàng đợi kiểm duyệt', desc: 'Xử lý báo cáo vi phạm theo mức độ ưu tiên, ẩn hoặc khôi phục bài đăng.', to: '/admin/moderation' },
    { icon: SearchIcon, title: 'Thu thập & Kiểm duyệt nguồn tin', desc: 'Quản lý dữ liệu mở, nguồn đối tác cấp phép và quy trình 5 bước trước xuất bản.', to: '/admin/listing-imports' },
    { icon: SearchIcon, title: 'Bảng tin công khai', desc: 'Kiểm tra danh sách tin phòng đang hiển thị trên Marketplace.', to: '/tim-phong' },
    { icon: FileTextIcon, title: 'Thông báo hệ thống', desc: 'Xem thông báo vận hành và cập nhật kiểm duyệt.', to: '/notifications' },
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

          {/* Landlord KPIs */}
          {isLandlord && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                  Tổng quan vận hành
                </h2>
                <span className="text-xs text-slate-400">Số liệu cập nhật tức thời</span>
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
                      <p className="text-xs text-slate-500 mt-1">Hóa đơn đã phát hành</p>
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

          {/* Role Workspace Modules */}
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Không gian làm việc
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
                        <Badge label="Sẵn sàng" variant="success" />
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
                        <Badge label="Sẵn sàng" variant="success" />
                      </div>
                      <h3 className="font-semibold text-slate-900 mb-1">{mod.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                    </Card>
                  )
                })}

              {isCollaborator && (
                <>
                  <Card hover onClick={() => navigate('/rooms')} className="cursor-pointer !p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                        <KeyIcon className="w-5 h-5" />
                      </div>
                      <Badge label="Sẵn sàng" variant="success" />
                    </div>
                    <h3 className="font-semibold text-slate-900 mb-1">Nguồn phòng được giao</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Xem danh sách phòng còn trống tại các khu trọ được chủ trọ cấp quyền.
                    </p>
                  </Card>
                  <Card hover onClick={() => navigate('/marketplace')} className="cursor-pointer !p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                        <SearchIcon className="w-5 h-5" />
                      </div>
                      <Badge label="Sẵn sàng" variant="success" />
                    </div>
                    <h3 className="font-semibold text-slate-900 mb-1">Đăng tin & Đối tác CTV</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Đăng bài kèm mã giới thiệu và theo dõi lịch sử khách hàng liên hệ.
                    </p>
                  </Card>
                </>
              )}

              {isAdmin &&
                adminModules.map((mod) => {
                  const Icon = mod.icon
                  return (
                    <Card key={mod.to} hover onClick={() => navigate(mod.to)} className="cursor-pointer !p-5">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <Badge label="Quản trị" variant="cyan" />
                      </div>
                      <h3 className="font-semibold text-slate-900 mb-1">{mod.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                    </Card>
                  )
                })}

              {!isLandlord && !isTenant && !isCollaborator && !isAdmin &&
                seekerModules.map((mod) => {
                  const Icon = mod.icon
                  return (
                    <Card key={mod.to} hover onClick={() => navigate(mod.to)} className="cursor-pointer !p-5">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <Badge label="Sẵn sàng" variant="success" />
                      </div>
                      <h3 className="font-semibold text-slate-900 mb-1">{mod.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                    </Card>
                  )
                })}
            </div>
          </div>

          {/* Security Footer Note */}
          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
            <ShieldCheckIcon className="w-4 h-4 text-cyan-700 flex-shrink-0" />
            <span>Mọi số liệu và thao tác đều được phân quyền và bảo vệ theo đúng tài khoản sở hữu.</span>
          </div>
        </div>
      </section>
    </Layout>
  )
}
