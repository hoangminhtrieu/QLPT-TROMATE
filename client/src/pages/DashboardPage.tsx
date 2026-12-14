import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import { useAuth } from '../services/authContext'
import {
  AccountRole,
  AccountSummaryResponse,
  fetchAccountSummaryApi,
  normalizeFrontendRoles,
  ROLE_META,
} from '../services/accountCenterApi'
import {
  BarChartIcon,
  BoltIcon,
  BookmarkIcon,
  BuildingIcon,
  ChatBubbleIcon,
  ChevronRightIcon,
  ClockIcon,
  FileTextIcon,
  KeyIcon,
  LogOutIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '../components/Icons'

interface KpiCardSpec {
  label: string
  value: string
  subtext: string
  accent?: string
}

interface QuickModuleSpec {
  icon: typeof BuildingIcon
  title: string
  desc: string
  to: string
  badge?: string
}

function buildRoleKpis(role: AccountRole, m: Record<string, number>): KpiCardSpec[] {
  const fmtVnd = (v?: number) => `${(v || 0).toLocaleString('vi-VN')} đ`

  if (role === 'LANDLORD') {
    return [
      {
        label: 'Khu trọ & Phòng',
        value: `${m.housesCount ?? 0} khu · ${m.roomsTotal ?? 0} phòng`,
        subtext: `${m.roomsAvailable ?? 0} trống · ${m.roomsOccupied ?? 0} đang thuê · ${m.roomsMaintenance ?? 0} bảo trì`,
        accent: 'text-[#0F2942]',
      },
      {
        label: 'Hợp đồng & Tin đăng',
        value: `${m.activeContracts ?? 0} hợp đồng hiệu lực`,
        subtext: `${m.publishedPosts ?? 0} tin đang hiển thị · ${m.draftPosts ?? 0} bản nháp`,
        accent: 'text-cyan-700',
      },
      {
        label: 'Lịch hẹn & Vận hành',
        value: `${m.pendingAppointments ?? 0} lịch hẹn chờ duyệt`,
        subtext: `${m.openMaintenance ?? 0} sự cố bảo trì · ${m.pendingPayments ?? 0} báo chuyển khoản`,
        accent: 'text-amber-700',
      },
      {
        label: 'Công nợ hóa đơn',
        value: fmtVnd(m.totalUnpaid),
        subtext: `Đã thu: ${fmtVnd(m.totalPaid)} / Tổng phát hành: ${fmtVnd(m.totalBilled)}`,
        accent: 'text-emerald-700',
      },
    ]
  }

  if (role === 'TENANT') {
    return [
      {
        label: 'Hợp đồng cư trú',
        value: `${m.activeContracts ?? 0} hợp đồng ACTIVE`,
        subtext: `${m.houseAnnouncements ?? 0} thông báo từ khu trọ`,
        accent: 'text-[#0F2942]',
      },
      {
        label: 'Hóa đơn cần thanh toán',
        value: fmtVnd(m.unpaidAmount),
        subtext: `${m.unpaidInvoicesCount ?? 0} hóa đơn chưa tất toán`,
        accent: 'text-amber-700',
      },
      {
        label: 'Giao dịch chờ xác nhận',
        value: `${m.pendingPayments ?? 0} giao dịch`,
        subtext: 'Chờ chủ trọ đối soát sao kê VietQR',
        accent: 'text-cyan-700',
      },
      {
        label: 'Bảo trì & Tin lưu',
        value: `${m.openMaintenance ?? 0} yêu cầu bảo trì`,
        subtext: `${m.savedPosts ?? 0} tin đăng đã lưu`,
        accent: 'text-emerald-700',
      },
    ]
  }

  if (role === 'COLLABORATOR') {
    return [
      {
        label: 'Nguồn phòng được cấp',
        value: `${m.availablePoolRooms ?? 0} phòng trống`,
        subtext: `${m.activePartnerships ?? 0} khu trọ liên kết · ${m.invitedPartnerships ?? 0} lời mời mới`,
        accent: 'text-[#0F2942]',
      },
      {
        label: 'Tin giới thiệu đang đăng',
        value: `${m.publishedReferralPosts ?? 0} tin đăng`,
        subtext: 'Tự động gắn mã referralCode theo dõi lead',
        accent: 'text-cyan-700',
      },
      {
        label: 'Khách hàng giới thiệu (Lead)',
        value: `${m.totalLeads ?? 0} lượt liên hệ`,
        subtext: `${m.convertedLeads ?? 0} lượt đã chốt thuê thành công`,
        accent: 'text-emerald-700',
      },
      {
        label: 'Hoa hồng ghi nhận',
        value: fmtVnd(m.unpaidCommission),
        subtext: `Chưa thanh toán · Đã đối soát: ${fmtVnd(m.paidCommission)}`,
        accent: 'text-amber-700',
      },
    ]
  }

  if (role === 'ADMIN') {
    return [
      {
        label: 'Tài khoản hệ thống',
        value: `${m.realUsersCount ?? 0} người dùng`,
        subtext: `${m.auditEventsCount ?? 0} bản ghi nhật ký Audit`,
        accent: 'text-[#0F2942]',
      },
      {
        label: 'Hàng đợi báo cáo vi phạm',
        value: `${m.openModerationReports ?? 0} báo cáo chờ xử lý`,
        subtext: `${m.publishedPostsCount ?? 0} tin chính chủ đang xuất bản`,
        accent: 'text-rose-700',
      },
      {
        label: 'Nguồn tin thu thập ngoài',
        value: `${m.pendingListingImports ?? 0} tin chờ xác minh`,
        subtext: 'Quy trình 5 bước kiểm duyệt quyền sử dụng',
        accent: 'text-cyan-700',
      },
      {
        label: 'Yêu cầu hỗ trợ người dùng',
        value: `${m.openSupportTickets ?? 0} phiếu đang mở`,
        subtext: 'Tiếp nhận từ cả 5 vai trò trong hệ thống',
        accent: 'text-amber-700',
      },
    ]
  }

  // SEEKER
  return [
    {
      label: 'Tin phòng đã lưu',
      value: `${m.savedPosts ?? 0} tin đã lưu`,
      subtext: 'Theo dõi biến động giá & trạng thái phòng trống',
      accent: 'text-[#0F2942]',
    },
    {
      label: 'Lịch hẹn xem phòng',
      value: `${m.confirmedAppointments ?? 0} lịch đã xác nhận`,
      subtext: `${m.pendingAppointments ?? 0} yêu cầu đang chờ chủ trọ phản hồi`,
      accent: 'text-cyan-700',
    },
    {
      label: 'Hộp thư trao đổi',
      value: `${m.conversationsCount ?? 0} cuộc trò chuyện`,
      subtext: 'Nhắn tin trực tiếp với chủ trọ & cộng tác viên',
      accent: 'text-emerald-700',
    },
    {
      label: 'Bài đăng cộng đồng',
      value: `${m.communityPosts ?? 0} bài đã tạo`,
      subtext: 'Tìm người ở ghép & đánh giá khu trọ',
      accent: 'text-amber-700',
    },
  ]
}

const ROLE_MODULES: Record<AccountRole, QuickModuleSpec[]> = {
  LANDLORD: [
    { icon: KeyIcon, title: 'Đăng tin cho thuê (Wizard 6 bước)', desc: 'Soạn tin bài bản theo từng bước: Khu vực → Thông tin → Ảnh → Video → Liên hệ → Xem trước.', to: '/account/post-new' },
    { icon: FileTextIcon, title: 'Danh sách & thống kê tin đăng', desc: 'Tìm kiếm, lọc trạng thái, chỉnh sửa, ẩn/đóng và xem lượt thích/lưu/bình luận.', to: '/account/posts' },
    { icon: BuildingIcon, title: 'Quản lý khu trọ & phòng', desc: 'Thêm khu trọ, sơ đồ phòng trống, cấu hình ngân hàng VietQR, điện nước & phí dịch vụ.', to: '/houses' },
    { icon: FileTextIcon, title: 'Hợp đồng & cư dân', desc: 'Lập nháp, kích hoạt nguyên tử đồng bộ bài đăng, gia hạn, bàn giao & quản lý tiền cọc.', to: '/contracts' },
    { icon: BoltIcon, title: 'Điện nước & chỉ số', desc: 'Chốt chỉ số kỳ mới tự nạp kỳ trước, ghi nhận thay đồng hồ và phụ phí.', to: '/utilities' },
    { icon: ReceiptIcon, title: 'Hóa đơn & Thanh toán VietQR', desc: 'Phát hành hóa đơn bất biến, sinh mã VietQR chuẩn NAPAS và đối soát chuyển khoản.', to: '/invoices' },
    { icon: ClockIcon, title: 'Lịch hẹn & Bảng thông báo', desc: 'Duyệt lịch khách hẹn xem phòng và đăng thông báo nội quy ghim cho cư dân.', to: '/appointments' },
    { icon: UsersIcon, title: 'Giới thiệu & Cộng tác viên', desc: 'Mời CTV theo khu trọ, theo dõi danh sách khách giới thiệu (lead) và đối soát hoa hồng.', to: '/account/referrals' },
    { icon: UsersIcon, title: 'Quản lý tài khoản & bảo mật', desc: 'Cập nhật hồ sơ, ảnh đại diện, số điện thoại, mật khẩu và các thiết bị đăng nhập.', to: '/account/profile' },
  ],
  TENANT: [
    { icon: FileTextIcon, title: 'Hợp đồng của tôi', desc: 'Xem chi tiết điều khoản thuê, thời hạn, tiền đặt cọc và quyền riêng tư hồ sơ.', to: '/my-contracts' },
    { icon: ReceiptIcon, title: 'Hóa đơn tiền thuê', desc: 'Xem bảng kê chi tiết từng khoản và quét mã VietQR chuyển khoản chính xác.', to: '/invoices' },
    { icon: BarChartIcon, title: 'Lịch sử chuyển khoản', desc: 'Theo dõi thông báo đã chuyển khoản và trạng thái chủ trọ xác nhận.', to: '/payments' },
    { icon: BoltIcon, title: 'Điện nước & chỉ số', desc: 'Kiểm tra minh bạch chỉ số cũ → mới, đơn giá áp dụng và lịch sử tiêu thụ.', to: '/utilities' },
    { icon: BuildingIcon, title: 'Bảng thông báo khu trọ', desc: 'Xem nội quy, lịch bảo trì điện nước và tin ghim từ chủ khu trọ nơi đang ở.', to: '/announcements' },
    { icon: ShieldCheckIcon, title: 'Bảo trì & Hỗ trợ', desc: 'Gửi yêu cầu sửa chữa phòng kèm ảnh hoặc gửi phiếu hỗ trợ tài khoản.', to: '/maintenance' },
  ],
  SEEKER: [
    { icon: SearchIcon, title: 'Tìm phòng & Dự toán TrueRent', desc: 'Tìm phòng theo 22 khu vực TP.HCM, bản đồ bán kính và tính tổng chi phí thuê thật.', to: '/tim-phong' },
    { icon: BookmarkIcon, title: 'Tin đã lưu & Bài cộng đồng', desc: 'Quản lý danh sách phòng yêu thích và các bài đăng tìm ở ghép / review của bạn.', to: '/account/posts' },
    { icon: KeyIcon, title: 'Đăng tin ở ghép / Review', desc: 'Tạo bài tìm bạn cùng phòng hoặc chia sẻ đánh giá thực tế qua Wizard trực quan.', to: '/account/post-new' },
    { icon: ClockIcon, title: 'Lịch hẹn xem phòng', desc: 'Theo dõi trạng thái xác nhận và lời nhắn chỉ đường từ chủ trọ.', to: '/appointments' },
    { icon: ChatBubbleIcon, title: 'Hộp thư & Tin nhắn', desc: 'Trao đổi trực tiếp theo thời gian thực với người đăng tin.', to: '/chat' },
    { icon: UsersIcon, title: 'Quản lý tài khoản & Hỗ trợ', desc: 'Cập nhật thông tin cá nhân, bảo mật phiên đăng nhập và tra cứu FAQ.', to: '/account/profile' },
  ],
  COLLABORATOR: [
    { icon: BuildingIcon, title: 'Nguồn phòng được cấp phép', desc: 'Xem danh sách phòng trống từ các chủ trọ đã liên kết hợp tác ACTIVE.', to: '/rooms' },
    { icon: KeyIcon, title: 'Đăng tin cho thuê (Wizard)', desc: 'Tạo tin đăng chuyên nghiệp trong phạm vi nguồn phòng được chủ trọ cấp quyền.', to: '/account/post-new' },
    { icon: FileTextIcon, title: 'Quản lý tin đăng của tôi', desc: 'Tìm kiếm, lọc trạng thái, cập nhật nội dung và theo dõi tương tác từng bài.', to: '/account/posts' },
    { icon: UsersIcon, title: 'Mã giới thiệu & Hoa hồng', desc: 'Sao chép liên kết giới thiệu, theo dõi lịch sử lead và trạng thái đối soát hoa hồng.', to: '/account/referrals' },
    { icon: ClockIcon, title: 'Lịch hẹn & Hộp thư khách', desc: 'Tiếp nhận lịch hẹn xem phòng và tư vấn khách tìm trọ trực tiếp.', to: '/appointments' },
    { icon: UsersIcon, title: 'Hồ sơ & Bảo mật tài khoản', desc: 'Quản lý thông tin liên hệ CTV, đổi mật khẩu và kiểm soát phiên đăng nhập.', to: '/account/profile' },
  ],
  ADMIN: [
    { icon: ShieldCheckIcon, title: 'Hàng đợi kiểm duyệt báo cáo', desc: 'Xử lý báo cáo bài đăng vi phạm theo mức độ ưu tiên, ẩn hoặc khôi phục kèm lý do.', to: '/admin/moderation' },
    { icon: SearchIcon, title: 'Thu thập & Kiểm duyệt nguồn tin', desc: 'Quản lý pipeline 5 bước cho dữ liệu mở OpenStreetMap và nguồn đối tác cấp phép.', to: '/admin/listing-imports' },
    { icon: UsersIcon, title: 'Người dùng & Phân quyền đa vai trò', desc: 'Tìm kiếm tài khoản, gán tổ hợp nhiều vai trò (US-015) và quản lý trạng thái hoạt động.', to: '/admin/users' },
    { icon: BarChartIcon, title: 'Nhật ký Audit hệ thống', desc: 'Tra cứu vết thay đổi quyền nhạy cảm, bảo mật mật khẩu và tác vụ quản trị (US-020).', to: '/admin/audit-logs' },
    { icon: FileTextIcon, title: 'Xử lý yêu cầu hỗ trợ', desc: 'Tiếp nhận và phản hồi phiếu yêu cầu hỗ trợ kỹ thuật/nghiệp vụ từ người dùng.', to: '/account/support' },
    { icon: UsersIcon, title: 'Hồ sơ & Phiên đăng nhập Admin', desc: 'Quản lý thông tin quản trị viên, đổi mật khẩu và thu hồi phiên đăng nhập từ xa.', to: '/account/profile' },
  ],
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const auth = useAuth()
  const { user, logout } = auth

  const authorizedRoles =
    auth.authorizedRoles && auth.authorizedRoles.length > 0
      ? auth.authorizedRoles
      : normalizeFrontendRoles(user?.roles)

  const activeRole: AccountRole =
    auth.activeRole && authorizedRoles.includes(auth.activeRole)
      ? auth.activeRole
      : authorizedRoles[0] || 'SEEKER'

  const [summary, setSummary] = useState<AccountSummaryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadSummary = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAccountSummaryApi(activeRole)
      setSummary(data)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải dữ liệu tổng quan tài khoản')
    } finally {
      setLoading(false)
    }
  }, [activeRole])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const roleMeta = ROLE_META[activeRole] || ROLE_META.SEEKER
  const kpis = buildRoleKpis(activeRole, summary?.metrics || {})
  const modules = ROLE_MODULES[activeRole] || ROLE_MODULES.SEEKER

  return (
    <Layout
      role={activeRole.toLowerCase() as any}
      breadcrumbs={[{ label: 'Trung tâm tài khoản' }, { label: `Tổng quan (${roleMeta.shortLabel})` }]}
    >
      <section className="py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-7">
          {error && <ErrorMessage message={error} />}

          {/* Account Center Hero Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-[#0B1F3A] via-[#0F2942] to-[#134263] text-white p-6 sm:p-8 shadow-lg">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-cyan-400 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-cyan-500/20 border-2 border-cyan-400 text-white font-extrabold text-xl flex items-center justify-center shrink-0">
                    {(user?.fullName?.[0] || user?.email?.[0] || 'T').toUpperCase()}
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge label={roleMeta.label} variant="cyan" />
                    <Badge label={user?.status || 'ACTIVE'} variant="success" />
                    {summary && (
                      <span className="text-xs text-cyan-200 font-medium">
                        {summary.account.activeSessionsCount} phiên đăng nhập hoạt động
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Xin chào, {user?.fullName || 'Thành viên TrọMate'}
                  </h1>
                  <p className="text-xs sm:text-sm text-white/85">
                    Mã tài khoản: <strong className="text-white">#{user?.id}</strong> · {user?.email}
                    {summary?.account.phone ? ` · SĐT: ${summary.account.phone}` : ''}
                  </p>
                  <p className="text-xs text-cyan-200">{roleMeta.tagline}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {['LANDLORD', 'COLLABORATOR'].includes(activeRole) ? (
                  <Button
                    onClick={() => navigate('/account/post-new')}
                    className="!bg-cyan-500 hover:!bg-cyan-400 !text-[#091A2B] font-bold"
                  >
                    + Đăng tin mới
                  </Button>
                ) : activeRole === 'ADMIN' ? (
                  <Button
                    onClick={() => navigate('/admin/moderation')}
                    className="!bg-cyan-500 hover:!bg-cyan-400 !text-[#091A2B] font-bold"
                  >
                    Hàng đợi kiểm duyệt
                  </Button>
                ) : (
                  <Button
                    onClick={() => navigate('/tim-phong')}
                    className="!bg-cyan-500 hover:!bg-cyan-400 !text-[#091A2B] font-bold"
                  >
                    Tìm phòng ngay
                  </Button>
                )}
                <Button variant="secondary" onClick={() => navigate('/account/profile')}>
                  Hồ sơ & Bảo mật
                </Button>
                <Button variant="secondary" onClick={handleLogout}>
                  <span className="inline-flex items-center gap-1.5">
                    <LogOutIcon className="w-4 h-4" />
                    <span>Đăng xuất</span>
                  </span>
                </Button>
              </div>
            </div>

            {/* Multi-Role Pill Switcher inside Dashboard Header */}
            {authorizedRoles.length > 1 && (
              <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-cyan-200 mr-1">
                  Tài khoản đa vai trò — chọn không gian làm việc:
                </span>
                {authorizedRoles.map((r) => {
                  const active = r === activeRole
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => auth.setActiveRole(r)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                        active
                          ? 'bg-cyan-400 text-[#091A2B] shadow-sm'
                          : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                      }`}
                    >
                      {ROLE_META[r]?.shortLabel || r}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Live Role-Scoped KPIs from MySQL */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500">
                Chỉ số thực tế — {roleMeta.shortLabel}
              </h2>
              <button
                type="button"
                onClick={() => void loadSummary()}
                className="text-xs font-semibold text-cyan-700 hover:underline"
              >
                Làm mới số liệu
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {kpis.map((kpi) => (
                <Card key={kpi.label} className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {kpi.label}
                  </p>
                  {loading ? (
                    <div className="mt-2 space-y-2">
                      <Skeleton height={28} width="70%" />
                      <Skeleton height={14} width="90%" />
                    </div>
                  ) : (
                    <>
                      <p className={`text-xl sm:text-2xl font-extrabold mt-1.5 ${kpi.accent || 'text-slate-900'}`}>
                        {kpi.value}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{kpi.subtext}</p>
                    </>
                  )}
                </Card>
              ))}
            </div>
          </div>

          {/* Two-Column Operational Grid: Modules (2/3) + Live Notifications & Account Health (1/3) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                Tác vụ thường dùng ({roleMeta.shortLabel})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {modules.map((mod) => {
                  const Icon = mod.icon
                  return (
                    <Card
                      key={mod.to + mod.title}
                      hover
                      onClick={() => navigate(mod.to)}
                      className="cursor-pointer !p-5"
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <ChevronRightIcon className="w-4 h-4 text-slate-400" />
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">{mod.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">{mod.desc}</p>
                    </Card>
                  )
                })}
              </div>
            </div>

            {/* Right Column: Recent Notifications & Account Quick Status */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Thông báo gần đây</h2>
                <Link to="/notifications" className="text-xs font-semibold text-cyan-700 hover:underline">
                  Xem tất cả ({summary?.account.unreadNotifications ?? 0} mới)
                </Link>
              </div>
              <Card className="!p-4 space-y-3">
                {loading ? (
                  <div className="space-y-2.5">
                    <Skeleton height={48} width="100%" />
                    <Skeleton height={48} width="100%" />
                  </div>
                ) : !summary || summary.recentNotifications.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-500 py-4 text-center">
                    Chưa có thông báo mới nào cho tài khoản của bạn.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {summary.recentNotifications.map((n) => (
                      <div key={n.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 line-clamp-1">{n.title}</p>
                          {!n.readAt && (
                            <span className="w-2 h-2 rounded-full bg-cyan-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2">{n.body}</p>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{new Date(n.createdAt).toLocaleString('vi-VN')}</span>
                          {n.linkUrl && (
                            <Link to={n.linkUrl} className="text-cyan-700 font-semibold hover:underline">
                              Chi tiết →
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="Trạng thái tài khoản" className="!p-4">
                <div className="space-y-2.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Số điện thoại liên hệ:</span>
                    <strong className="text-slate-900">
                      {summary?.account.phone || 'Chưa cập nhật'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Phiên đăng nhập hiệu lực:</span>
                    <strong className="text-slate-900">
                      {summary?.account.activeSessionsCount ?? 1} thiết bị
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Yêu cầu hỗ trợ đang mở:</span>
                    <strong className="text-slate-900">
                      {summary?.account.openSupportCount ?? 0} phiếu
                    </strong>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Link to="/account/profile" className="font-semibold text-cyan-700 hover:underline">
                      Cài đặt bảo mật →
                    </Link>
                    <Link to="/account/support" className="font-semibold text-slate-700 hover:underline">
                      Hỗ trợ & FAQ →
                    </Link>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  )
}
