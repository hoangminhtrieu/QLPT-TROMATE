import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge from '../components/Badge'
import EmptyState from '../components/EmptyState'
import { ReceiptIcon, ShieldCheckIcon } from '../components/Icons'

const GATEWAY_STATUS_LIST = [
  {
    name: 'Chuyển khoản ngân hàng đối soát Ví dịch vụ',
    status: 'Chưa kích hoạt (Chờ phê duyệt nghiệp vụ)',
  },
  {
    name: 'Cổng ví điện tử / Thẻ nội địa NAPAS',
    status: 'Chưa tích hợp',
  },
]

export default function AccountWalletPage() {
  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Ví dịch vụ đăng tin (Prototype)' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
        {/* Mandatory DEMO / PROTOTYPE Isolation Banner */}
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 sm:p-5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge label="DEMO / PROTOTYPE" variant="warning" />
            <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Giao diện nguyên mẫu Ví dịch vụ đăng tin — Chưa kích hoạt nạp/rút tiền thật
            </span>
          </div>
          <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            Trang này minh họa cấu trúc <strong>Ví phí dịch vụ quảng bá tin đăng</strong> đang đề xuất mở rộng phạm vi (chưa ghi có số dư, không nạp hoặc rút tiền thật).
            <strong className="block mt-1">
              Lưu ý tách biệt nghiệp vụ: Để xuất mã VietQR thu tiền thuê phòng và đối soát thanh toán hóa đơn cư dân (đã hoạt động thực tế), vui lòng truy cập khu vực Hóa đơn & Thanh toán tiền thuê bên dưới.
            </strong>
          </p>
          <div className="pt-1 flex flex-wrap gap-2.5">
            <Link
              to="/payments"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white px-3.5 py-2 text-xs font-bold transition-colors"
            >
              <ReceiptIcon className="w-4 h-4" />
              <span>Mở Thanh toán tiền thuê & VietQR hoạt động thật →</span>
            </Link>
            <Link
              to="/invoices"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100/60 text-amber-950 px-3.5 py-2 text-xs font-bold transition-colors"
            >
              <span>Xem Hóa đơn tiền thuê</span>
            </Link>
          </div>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Ví dịch vụ đăng tin & Lịch sử giao dịch
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tổng quan số dư ví dịch vụ quảng bá tin đăng (chế độ Prototype có gắn nhãn DEMO).
          </p>
        </div>

        {/* Prototype Balance Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="!p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Số dư ví dịch vụ
              </p>
              <Badge label="DEMO" variant="warning" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-2">0 đ</p>
            <p className="text-xs text-slate-500 mt-1">Chưa mở chức năng nạp tiền thật</p>
          </Card>

          <Card className="!p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Khuyến mãi / Điểm thưởng
              </p>
              <Badge label="DEMO" variant="warning" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-2">0 đ</p>
            <p className="text-xs text-slate-500 mt-1">Chưa áp dụng chương trình thưởng tài chính</p>
          </Card>

          <Card className="!p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Chi phí đăng tin hiện tại
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-2">0 đ / tin</p>
            <p className="text-xs text-slate-500 mt-1">Miễn phí theo Gói Tiêu Chuẩn hiện hành</p>
          </Card>
        </div>

        {/* Top-up Gateways Readiness (Strictly Disabled / Honest Status) */}
        <Card title="Trạng thái kênh nạp ví dịch vụ (Chưa kích hoạt)">
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-slate-600">
              Theo nguyên tắc an toàn tài chính, các phương thức nạp và rút ví dịch vụ chỉ được bật sau khi Product Owner phê duyệt quy trình đối soát kế toán và cổng thanh toán.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GATEWAY_STATUS_LIST.map((gw) => (
                <div
                  key={gw.name}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-start justify-between gap-3 opacity-80"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800">{gw.name}</p>
                    <p className="text-xs text-slate-500">{gw.status}</p>
                  </div>
                  <button
                    type="button"
                    disabled
                    className="rounded-xl bg-slate-200 text-slate-500 px-3 py-1.5 text-xs font-bold cursor-not-allowed shrink-0"
                  >
                    Đang khóa
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Empty Transaction Ledger */}
        <Card title="Lịch sử biến động ví dịch vụ đăng tin">
          <EmptyState
            icon={<ShieldCheckIcon className="w-8 h-8 text-slate-400 mx-auto" />}
            title="Chưa có giao dịch ví dịch vụ nào"
            description="Hệ thống không tạo giao dịch ví giả lập. Mọi giao dịch thanh toán tiền thuê nhà thực tế của Chủ trọ và Khách thuê được quản lý riêng tại mục Thanh toán tiền thuê VietQR."
          />
        </Card>
      </div>
    </Layout>
  )
}
