import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import ErrorMessage from '../components/ErrorMessage'
import { BuildingIcon, ShieldCheckIcon, ReceiptIcon } from '../components/Icons'
import { useAuth } from '../services/authContext'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Đăng nhập thất bại')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout role="guest">
      <section className="min-h-[calc(100vh-140px)] flex items-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 via-white to-cyan-50/40">
        <div className="max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left PropTech Brand Panel */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-between rounded-3xl bg-gradient-to-br from-[#0B1F3A] via-[#0F2942] to-[#134263] text-white p-10 shadow-xl">
            <div className="space-y-4">
              <Badge label="TrọMate · Quản lý & Thuê trọ" variant="cyan" />
              <h2 className="text-3xl font-bold tracking-tight text-white leading-tight">
                Vận hành khu trọ chuẩn mực, minh bạch từng kỳ hóa đơn.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Quản lý khu trọ, phòng, hợp đồng, chốt chỉ số điện nước và phát hành hóa đơn bất biến trên một nền tảng duy nhất.
              </p>
            </div>
            <div className="mt-10 space-y-4 border-t border-white/15 pt-6 text-sm text-slate-200">
              <div className="flex items-start gap-3">
                <BuildingIcon className="w-5 h-5 text-cyan-300 mt-0.5 flex-shrink-0" />
                <span>Quản lý khu trọ, cấu hình đơn giá theo ngày hiệu lực và phân quyền CTV.</span>
              </div>
              <div className="flex items-start gap-3">
                <ReceiptIcon className="w-5 h-5 text-cyan-300 mt-0.5 flex-shrink-0" />
                <span>Chốt chỉ số điện nước, tính tiền minh bạch đến từng đồng và chia sẻ hóa đơn.</span>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheckIcon className="w-5 h-5 text-cyan-300 mt-0.5 flex-shrink-0" />
                <span>Bảo vệ quyền sở hữu tài sản và tách biệt dữ liệu theo đúng vai trò.</span>
              </div>
            </div>
          </div>

          {/* Right Auth Form Card */}
          <div className="lg:col-span-6 flex justify-center">
            <Card className="w-full max-w-md !p-8">
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900">Đăng nhập TrọMate</h1>
                <p className="text-sm text-slate-500 mt-1">
                  Truy cập không gian quản lý khu trọ hoặc theo dõi hợp đồng, hóa đơn của bạn.
                </p>
              </div>

              {error && (
                <div className="mb-4">
                  <ErrorMessage message={error} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="form-group">
                  <label className="label" htmlFor="signin-email">Email</label>
                  <input
                    id="signin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field"
                    placeholder="you@example.com"
                  />
                </div>

                <div className="form-group">
                  <label className="label" htmlFor="signin-password">Mật khẩu</label>
                  <input
                    id="signin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field"
                    placeholder="••••••••"
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  loading={loading}
                  disabled={loading}
                  className="w-full mt-2"
                >
                  {loading ? 'Đang xử lý...' : 'Đăng nhập'}
                </Button>
              </form>

              <p className="text-center text-sm text-slate-600 mt-6 pt-5 border-t border-slate-100">
                Chưa có tài khoản?{' '}
                <Link to="/signup" className="text-cyan-700 hover:text-cyan-800 font-semibold">
                  Đăng ký ngay
                </Link>
              </p>
            </Card>
          </div>
        </div>
      </section>
    </Layout>
  )
}
