import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import {
  BuildingIcon,
  CheckCircleIcon,
  FileTextIcon,
  KeyIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '../components/Icons'
import { useAuth } from '../services/authContext'

const CORE_PILLARS = [
  {
    icon: BuildingIcon,
    title: 'Quản lý khu trọ tập trung',
    desc: 'Quản lý thông tin cơ sở, tọa độ, tài khoản ngân hàng nhận thanh toán và cấu hình giá điện nước theo khu trọ.',
    status: 'Đã sẵn sàng',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Phân quyền & Cộng tác viên',
    desc: 'Kiểm soát truy cập theo vai trò Chủ trọ, Cộng tác viên, Người thuê với nhật ký kiểm toán rõ ràng.',
    status: 'Đã sẵn sàng',
  },
  {
    icon: SearchIcon,
    title: 'Tìm phòng & Minh bạch chi phí',
    desc: 'Tìm kiếm phòng trọ, xem trạng thái phòng trống và tính tổng chi phí thực tế trước khi đặt cọc.',
    status: 'Đang phát triển',
  },
]

const ROLE_CARDS = [
  {
    icon: BuildingIcon,
    role: 'Dành cho Chủ trọ',
    items: [
      'Thêm, sửa, theo dõi nhiều khu trọ',
      'Cấu hình giá điện, nước, phí dịch vụ',
      'Cấp và thu hồi quyền Cộng tác viên',
    ],
  },
  {
    icon: UsersIcon,
    role: 'Dành cho Cộng tác viên',
    items: [
      'Xem đúng nguồn phòng được chủ trọ cấp phép',
      'Cập nhật thông tin dẫn khách minh bạch',
      'Không truy cập dữ liệu tài chính nhạy cảm',
    ],
  },
  {
    icon: KeyIcon,
    role: 'Dành cho Người tìm & thuê trọ',
    items: [
      'Đăng ký tài khoản và quản lý hồ sơ an toàn',
      'Tìm phòng theo khu vực, ngân sách (Sprint tiếp theo)',
      'Theo dõi hợp đồng và hóa đơn VietQR (Sprint tiếp theo)',
    ],
  },
]

export default function HomePage() {
  const { user } = useAuth()
  const primaryHref = user ? '/dashboard' : '/signup'
  const primaryLabel = user ? 'Vào bảng điều khiển' : 'Đăng ký sử dụng'

  return (
    <Layout role="guest" showSidebar={false}>
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#0F2942] via-[#153A5B] to-[#0D5C63] text-white py-16 sm:py-20">
        <div className="page-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-teal-400/15 text-teal-200 border border-teal-300/25 mb-5">
                Nền tảng PropTech quản lý & kết nối nhà trọ
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight mb-5">
                Vận hành khu trọ chuyên nghiệp, minh bạch từ ngày đầu
              </h1>
              <p className="text-slate-200 text-base sm:text-lg max-w-2xl mb-8 leading-relaxed">
                TrọMate giúp chủ trọ chuẩn hóa danh sách cơ sở, cấu hình biểu giá điện nước,
                phân quyền cộng tác viên an toàn và từng bước tự động hóa hợp đồng, hóa đơn.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to={primaryHref}
                  className="inline-flex items-center justify-center px-5 py-3 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-sm transition-colors"
                >
                  {primaryLabel}
                </Link>
                {!user && (
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center px-5 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/25 font-semibold text-sm transition-colors"
                  >
                    Đăng nhập hệ thống
                  </Link>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-6 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                  Phân hệ cốt lõi
                </p>
                <div className="space-y-3">
                  <div className="flex items-start gap-3 bg-white/5 rounded-xl p-3">
                    <BuildingIcon className="w-5 h-5 text-teal-300 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-white">Khu trọ & Cấu hình biểu giá</p>
                      <p className="text-xs text-slate-300">Quản lý cơ sở, giá điện, nước, dịch vụ & ngân hàng.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 bg-white/5 rounded-xl p-3">
                    <FileTextIcon className="w-5 h-5 text-teal-300 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-white">Hợp đồng & Cư dân</p>
                      <p className="text-xs text-slate-300">Chuẩn hóa hồ sơ thuê phòng (theo lộ trình Sprint 05).</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 bg-white/5 rounded-xl p-3">
                    <ReceiptIcon className="w-5 h-5 text-teal-300 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-white">Hóa đơn & VietQR</p>
                      <p className="text-xs text-slate-300">Đối soát thu chi và công nợ (theo lộ trình Sprint 07–08).</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="py-14 bg-white border-b border-slate-200">
        <div className="page-container">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
              Tính năng trọng tâm
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Thiết kế bám sát quy trình vận hành thực tế của chủ trọ, cộng tác viên và người thuê.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CORE_PILLARS.map((item) => {
              const Icon = item.icon
              const isReady = item.status === 'Đã sẵn sàng'
              return (
                <Card key={item.title} hover className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span
                        className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                          isReady
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 mb-2">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* Role Overview */}
      <section className="py-14 bg-slate-50">
        <div className="page-container">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
              Giải pháp theo từng vai trò
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Phân tách dữ liệu và quyền thao tác rõ ràng giữa các nhóm người dùng.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon
              return (
                <Card key={card.role}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{card.role}</h3>
                  </div>
                  <ul className="space-y-2.5">
                    {card.items.map((text) => (
                      <li key={text} className="flex items-start gap-2 text-sm text-slate-600">
                        <CheckCircleIcon className="w-4 h-4 text-teal-600 mt-0.5 flex-shrink-0" />
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )
            })}
          </div>
        </div>
      </section>
    </Layout>
  )
}
