import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ModalDialog from '../components/ModalDialog'
import { CheckCircleIcon, ShieldCheckIcon } from '../components/Icons'
import { fetchMyPosts } from '../services/postApi'

export default function AccountMembershipPage() {
  const navigate = useNavigate()
  const [activeListingsCount, setActiveListingsCount] = useState<number | null>(null)
  const [proposalModalPlan, setProposalModalPlan] = useState<string | null>(null)

  useEffect(() => {
    fetchMyPosts()
      .then((list) => {
        setActiveListingsCount(list.filter((p) => p.status === 'PUBLISHED').length)
      })
      .catch(() => setActiveListingsCount(0))
  }, [])

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Hội viên & Gói đăng tin' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-7">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge label="Phân định rõ Gói hoạt động thật & Gói đề xuất mở rộng" variant="cyan" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Hội viên & Gói đăng tin TrọMate
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
            Bảng đối chiếu dưới đây phân biệt minh bạch giữa <strong>Gói tiêu chuẩn đang vận hành thật</strong> trên toàn hệ thống TrọMate và <strong>các gói dịch vụ đang ở giai đoạn đề xuất phạm vi</strong> (chờ Product Owner phê duyệt chính sách biểu phí, không mở giao dịch mua gói giả lập).
          </p>
        </div>

        {/* Comparison Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* PLAN 1: ACTIVE IN PRODUCTION */}
          <Card className="!p-6 border-2 border-cyan-500 shadow-md flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Badge label="ĐANG SỬ DỤNG THẬT" variant="success" />
                <span className="text-xs font-bold text-cyan-800">Backlog Sprint 01–12</span>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-[#0F2942]">Gói Tiêu Chuẩn TrọMate</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Áp dụng mặc định cho mọi tài khoản Chủ trọ & Cộng tác viên đã xác thực.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
                <p className="text-sm font-extrabold text-slate-900">Miễn phí trong phạm vi hiện hành</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tin đang hiển thị của bạn:{' '}
                  <strong className="text-[#0F2942]">
                    {activeListingsCount === null ? '...' : `${activeListingsCount} tin`}
                  </strong>
                </p>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                {[
                  'Đăng tin qua Wizard 6 bước & Đồng bộ phòng trống 1 chạm',
                  'Tự động đóng tin khi kích hoạt hợp đồng ACTIVE (US-127)',
                  'Tích hợp bảng dự toán chi phí minh bạch TrueRent',
                  'Quản lý khu trọ, hợp đồng, điện nước & hóa đơn VietQR',
                  'Nhận lịch hẹn xem phòng & Chat thời gian thực',
                  'Phân quyền Cộng tác viên & theo dõi mã giới thiệu (Lead)',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100">
              <Button className="w-full" onClick={() => navigate('/account/post-new')}>
                Đăng tin ngay với gói hiện tại
              </Button>
            </div>
          </Card>

          {/* PLAN 2: PROPOSED / PROTOTYPE */}
          <Card className="!p-6 border border-slate-200 bg-white flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Badge label="ĐANG ĐỀ XUẤT (PROTOTYPE)" variant="warning" />
                <span className="text-xs text-slate-400">Ngoài Backlog hiện tại</span>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Gói Hiển Thị Ưu Tiên</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Đề xuất dành cho chủ nhà cần đẩy nhanh tốc độ lấp phòng trống theo đợt.
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5">
                <p className="text-sm font-bold text-amber-950">Chưa ban hành biểu phí</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Chờ Product Owner phê duyệt chính sách giá & quy tắc xếp hạng.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600">
                {[
                  'Bao gồm toàn bộ tính năng thực tế của Gói Tiêu Chuẩn',
                  '[Đề xuất] Nhãn nhận diện Tin Ưu Tiên minh bạch trên danh sách',
                  '[Đề xuất] Lịch hẹn tự động làm mới thứ tự hiển thị theo khung giờ',
                  '[Đề xuất] Báo cáo phân tích tỷ lệ chuyển đổi theo từng khu vực',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <ShieldCheckIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => setProposalModalPlan('Gói Hiển Thị Ưu Tiên')}
              >
                Xem trạng thái đề xuất (Chưa mở bán)
              </Button>
            </div>
          </Card>

          {/* PLAN 3: PROPOSED ENTERPRISE / PROTOTYPE */}
          <Card className="!p-6 border border-slate-200 bg-white flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Badge label="ĐANG ĐỀ XUẤT (PROTOTYPE)" variant="warning" />
                <span className="text-xs text-slate-400">Ngoài Backlog hiện tại</span>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Gói Vận Hành Chuỗi Trọ</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Đề xuất mở rộng cho đơn vị vận hành chuỗi căn hộ dịch vụ nhiều chi nhánh.
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5">
                <p className="text-sm font-bold text-amber-950">Chưa ban hành biểu phí</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Chờ Product Owner phê duyệt quy chế hội viên & hợp đồng dịch vụ.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600">
                {[
                  'Bao gồm toàn bộ tính năng vận hành khu trọ & hóa đơn hiện có',
                  '[Đề xuất] Trang hồ sơ thương hiệu chuỗi nhà trọ riêng biệt',
                  '[Đề xuất] Phân quyền nhân sự vận hành đa cấp theo chi nhánh',
                  '[Đề xuất] Kết xuất báo cáo kế toán định kỳ theo biểu mẫu tùy chỉnh',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <ShieldCheckIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => setProposalModalPlan('Gói Vận Hành Chuỗi Trọ')}
              >
                Xem trạng thái đề xuất (Chưa mở bán)
              </Button>
            </div>
          </Card>
        </div>

        {/* Comparison Matrix Table */}
        <Card title="Bảng đối chiếu phạm vi tính năng thực tế vs đề xuất">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Hạng mục tính năng</th>
                  <th className="py-2.5 pr-4 font-semibold">Tiêu Chuẩn (Hoạt động thật)</th>
                  <th className="py-2.5 pr-4 font-semibold">Hiển Thị Ưu Tiên (Đề xuất)</th>
                  <th className="py-2.5 font-semibold">Vận Hành Chuỗi (Đề xuất)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Đăng tin Wizard 6 bước & Đồng bộ phòng 1 chạm</td>
                  <td className="py-2.5 pr-4 text-emerald-700 font-bold">Đang hoạt động</td>
                  <td className="py-2.5 pr-4">Kế thừa</td>
                  <td className="py-2.5">Kế thừa</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Quản lý hợp đồng, chỉ số điện nước & hóa đơn VietQR</td>
                  <td className="py-2.5 pr-4 text-emerald-700 font-bold">Đang hoạt động</td>
                  <td className="py-2.5 pr-4">Kế thừa</td>
                  <td className="py-2.5">Kế thừa</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Đẩy tin ưu tiên & tự động làm mới theo khung giờ</td>
                  <td className="py-2.5 pr-4 text-slate-400">Không bao gồm</td>
                  <td className="py-2.5 pr-4 text-amber-700 font-semibold">Chờ phê duyệt</td>
                  <td className="py-2.5 text-amber-700 font-semibold">Chờ phê duyệt</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Thanh toán mua gói thương mại trực tuyến</td>
                  <td className="py-2.5 pr-4 text-slate-500">Miễn phí</td>
                  <td className="py-2.5 pr-4 text-rose-700 font-semibold">Đã khóa (Chưa mở bán)</td>
                  <td className="py-2.5 text-rose-700 font-semibold">Đã khóa (Chưa mở bán)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        {proposalModalPlan && (
          <ModalDialog
            isOpen={Boolean(proposalModalPlan)}
            onClose={() => setProposalModalPlan(null)}
            title={`Thông tin phạm vi — ${proposalModalPlan}`}
          >
            <div className="space-y-4 text-sm text-slate-700">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-amber-950 text-xs leading-relaxed">
                <strong>Thông báo minh bạch:</strong> Tính năng mua gói hội viên thương mại chưa nằm trong Product Backlog đã phê duyệt. Hệ thống <strong>không thực hiện giao dịch mua gói giả lập</strong> và không trừ tiền người dùng.
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Bạn hiện vẫn có thể sử dụng đầy đủ 100% chức năng đăng tin, quản lý phòng, hợp đồng, hóa đơn VietQR và cộng tác viên thông qua <strong>Gói Tiêu Chuẩn TrọMate</strong> hoàn toàn miễn phí. Nếu muốn gửi đề xuất nhu cầu sử dụng gói nâng cao cho Product Owner, vui lòng gửi qua Trung tâm hỗ trợ.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setProposalModalPlan(null)}>
                  Đóng
                </Button>
                <Button onClick={() => navigate('/account/support')}>
                  Gửi góp ý tới Hỗ trợ
                </Button>
              </div>
            </div>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
