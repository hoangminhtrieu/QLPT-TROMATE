export default function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="bg-white border-t border-gray-100 mt-auto">
      <div className="page-container py-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-6">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🏡</span>
              <span className="font-semibold text-primary-700">TrọMate</span>
            </div>
            <p className="text-sm text-gray-500">
              Nền tảng quản lý và tìm phòng trọ toàn diện
            </p>
          </div>

          {/* Links */}
          <div>
            <h3 className="font-semibold text-sm mb-3">Liên kết</h3>
            <ul className="space-y-2 text-sm text-gray-500">
              <li><a href="/about" className="hover:text-primary-700 transition-colors">Về chúng tôi</a></li>
              <li><a href="/contact" className="hover:text-primary-700 transition-colors">Liên hệ</a></li>
              <li><a href="/faq" className="hover:text-primary-700 transition-colors">Câu hỏi thường gặp</a></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h3 className="font-semibold text-sm mb-3">Pháp lý</h3>
            <ul className="space-y-2 text-sm text-gray-500">
              <li><a href="/terms" className="hover:text-primary-700 transition-colors">Điều khoản sử dụng</a></li>
              <li><a href="/privacy" className="hover:text-primary-700 transition-colors">Chính sách bảo mật</a></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-gray-100 text-center text-sm text-gray-400">
          © {currentYear} TrọMate. Phát triển theo Product Backlog V3.
        </div>
      </div>
    </footer>
  )
}
