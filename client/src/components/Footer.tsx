import { Link } from 'react-router-dom'
import { LogoMark } from './Icons'

export default function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="bg-[#0B1F33] text-slate-300 border-t border-slate-800 mt-auto">
      <div className="page-container py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <LogoMark className="w-8 h-8" />
              <span className="text-lg font-bold text-white">TrọMate</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Nền tảng PropTech quản lý khu trọ, cấu hình chi phí minh bạch và kết nối người thuê theo Product Backlog chính thức.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Người tìm trọ
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><a href="/#featured-rooms" className="hover:text-teal-300">Phòng trọ nổi bật</a></li>
              <li><a href="/#discovery" className="hover:text-teal-300">Khám phá theo nhu cầu</a></li>
              <li><a href="/#truerent" className="hover:text-teal-300">Tìm hiểu TrueRent</a></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Chủ trọ & CTV
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link to="/login" className="hover:text-teal-300">Đăng nhập hệ thống</Link></li>
              <li><Link to="/signup" className="hover:text-teal-300">Đăng ký tài khoản</Link></li>
              <li><Link to="/dashboard" className="hover:text-teal-300">Bảng điều khiển</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Hướng dẫn & Chính sách
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><a href="/#trust" className="hover:text-teal-300">Nguyên tắc minh bạch</a></li>
              <li><a href="/#landlord-section" className="hover:text-teal-300">Quy trình quản lý khu trọ</a></li>
              <li className="text-slate-500">Điều khoản & Chính sách (Đang cập nhật)</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>© {currentYear} TrọMate — Đồ án chuyên ngành PropTech All-in-One.</span>
          <span>Màu nhận diện: Navy · Teal · Cream</span>
        </div>
      </div>
    </footer>
  )
}
