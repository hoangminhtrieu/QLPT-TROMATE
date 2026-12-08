import { useEffect, useState } from 'react'
import axios from 'axios'
import Layout from '../components/Layout'
import Spinner from '../components/Spinner'
import ErrorMessage from '../components/ErrorMessage'
import Card from '../components/Card'

interface HealthCheck {
  status: string
  timestamp: string
  database: string
}

const FEATURES = [
  { icon: '🏠', title: 'Quản lý khu trọ', desc: 'Quản lý thông tin khu trọ và phòng trống hiệu quả' },
  { icon: '📄', title: 'Hợp đồng điện tử', desc: 'Tạo và quản lý hợp đồng thuê trực tuyến' },
  { icon: '🔍', title: 'Tìm phòng trọ', desc: 'Tìm kiếm phòng trọ phù hợp với nhu cầu' },
]

function SystemStatus() {
  const [data, setData] = useState<HealthCheck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const fetch = () => {
    setLoading(true)
    setError(null)
    axios.get<HealthCheck>('/api/health')
      .then(res => setData(res.data))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetch() }, [])

  return (
    <Card className="max-w-sm mx-auto text-left">
      <h3 className="mb-4">Trạng thái hệ thống</h3>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Spinner size="sm" /> Đang kiểm tra...
        </div>
      )}

      {error && <ErrorMessage message={error} onRetry={fetch} />}

      {data && (
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-gray-500">Backend</dt>
            <dd><span className="badge-success">{data.status}</span></dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gray-500">Database</dt>
            <dd><span className="badge-success">{data.database}</span></dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gray-500">Thời gian</dt>
            <dd className="text-gray-600">{new Date(data.timestamp).toLocaleString('vi-VN')}</dd>
          </div>
        </dl>
      )}
    </Card>
  )
}

export default function HomePage() {
  return (
    <Layout role="guest">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-600 to-primary-800 text-white section">
        <div className="page-container text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Chào mừng đến với TrọMate
          </h2>
          <p className="text-primary-100 max-w-xl mx-auto text-base sm:text-lg">
            Giải pháp quản lý nhà trọ toàn diện — đơn giản, hiệu quả, hiện đại.
          </p>
        </div>
      </section>

      {/* Status */}
      <section className="section">
        <div className="page-container">
          <SystemStatus />
        </div>
      </section>

      {/* Features */}
      <section className="section bg-white border-t border-gray-100">
        <div className="page-container">
          <h2 className="text-center mb-8 sm:mb-10">Tính năng nổi bật</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(f => (
              <Card key={f.title} hover className="text-center">
                <div className="text-4xl mb-3">{f.icon}</div>
                <h3 className="mb-2">{f.title}</h3>
                <p className="text-sm text-gray-500">{f.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  )
}
