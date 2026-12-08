import { useEffect, useState } from 'react'
import axios from 'axios'

interface HealthCheck {
  status: string
  timestamp: string
  database: string
}

function HomePage() {
  const [health, setHealth] = useState<HealthCheck | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    axios.get<HealthCheck>('/api/health')
      .then(response => setHealth(response.data))
      .catch(err => setError(err.message))
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <h1 className="text-3xl font-bold text-primary-600">TrọMate</h1>
          <p className="text-gray-600 mt-1">Nền tảng quản lý và tìm phòng trọ</p>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-gray-900 sm:text-5xl md:text-6xl">
            Chào mừng đến với <span className="text-primary-600">TrọMate</span>
          </h2>
          <p className="mt-3 max-w-md mx-auto text-base text-gray-500 sm:text-lg md:mt-5 md:text-xl md:max-w-3xl">
            Website đang trong giai đoạn phát triển
          </p>

          {/* System Status */}
          <div className="mt-10 max-w-sm mx-auto">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">Trạng thái hệ thống</h3>

              {health && (
                <div className="space-y-2 text-left">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Backend:</span>
                    <span className="font-semibold text-green-600">{health.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Database:</span>
                    <span className="font-semibold text-green-600">{health.database}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Thời gian:</span>
                    <span className="text-sm text-gray-500">
                      {new Date(health.timestamp).toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>
              )}

              {error && (
                <div className="text-red-600">
                  <p className="font-semibold">Lỗi kết nối:</p>
                  <p className="text-sm">{error}</p>
                </div>
              )}

              {!health && !error && (
                <div className="text-gray-500">Đang kiểm tra...</div>
              )}
            </div>
          </div>

          {/* Features Grid */}
          <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="text-primary-600 text-4xl mb-4">🏠</div>
              <h3 className="text-lg font-semibold mb-2">Quản lý khu trọ</h3>
              <p className="text-gray-600 text-sm">Quản lý thông tin khu trọ và phòng trống hiệu quả</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="text-primary-600 text-4xl mb-4">📝</div>
              <h3 className="text-lg font-semibold mb-2">Hợp đồng điện tử</h3>
              <p className="text-gray-600 text-sm">Tạo và quản lý hợp đồng thuê trọ trực tuyến</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="text-primary-600 text-4xl mb-4">🔍</div>
              <h3 className="text-lg font-semibold mb-2">Tìm phòng trọ</h3>
              <p className="text-gray-600 text-sm">Tìm kiếm phòng trọ phù hợp với nhu cầu</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 bg-white border-t">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-gray-500 text-sm">
            © 2024 TrọMate. Phát triển theo Product Backlog V3.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default HomePage
