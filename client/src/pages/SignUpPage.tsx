import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import ErrorMessage from '../components/ErrorMessage'
import { BuildingIcon, ShieldCheckIcon, KeyIcon } from '../components/Icons'
import { useAuth } from '../services/authContext'

export default function SignUpPage() {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Mật khẩu phải ít nhất 8 ký tự')
      return
    }

    setLoading(true)
    try {
      await register(email, fullName, password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Đăng ký thất bại')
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
              <Badge label="Bắt đầu với TrọMate" variant="cyan" />
              <h2 className="text-3xl font-bold tracking-tight text-white leading-tight">
                Tạo tài khoản và chuẩn hóa quản lý khu trọ của bạn.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Thiết lập khu trọ, bảng giá điện nước, danh sách phòng và quy trình bàn giao trong vài phút.
              </p>
            </div>
            <div className="mt-10 space-y-4 border-t border-white/15 pt-6 text-sm text-slate-200">
              <div className="flex items-start gap-3">
                <BuildingIcon className="w-5 h-5 text-cyan-300 mt-0.5 flex-shrink-0" />
                <span>Không gian làm việc thống nhất cho Chủ trọ, Khách thuê và Cộng tác viên.</span>
              </div>
              <div className="flex items-start gap-3">
                <KeyIcon className="w-5 h-5 text-cyan-300 mt-0.5 flex-shrink-0" />
                <span>Theo dõi trạng thái phòng trống, đang thuê, bảo trì theo dữ liệu thực tế.</span>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheckIcon className="w-5 h-5 text-cyan-300 mt-0.5 flex-shrink-0" />
                <span>Bảo vệ tài khoản với phiên đăng nhập an toàn và kiểm soát thiết bị truy cập.</span>
              </div>
            </div>
          </div>

          {/* Right Auth Form Card */}
          <div className="lg:col-span-6 flex justify-center">
            <Card className="w-full max-w-md !p-8">
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900">Tạo tài khoản</h1>
                <p className="text-sm text-slate-500 mt-1">
                  Nhập thông tin cơ bản để bắt đầu sử dụng hệ thống TrọMate.
                </p>
              </div>

              {error && (
                <div className="mb-4">
                  <ErrorMessage message={error} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="form-group">
                  <label className="label" htmlFor="signup-name">Họ và tên</label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="input-field"
                    placeholder="Nguyễn Văn A"
                  />
                </div>

                <div className="form-group">
                  <label className="label" htmlFor="signup-email">Email</label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field"
                    placeholder="you@example.com"
                  />
                </div>

                <div className="form-group">
                  <label className="label" htmlFor="signup-password">Mật khẩu</label>
                  <input
                    id="signup-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field"
                    placeholder="••••••••"
                  />
                  <p className="text-xs text-slate-500">Tối thiểu 8 ký tự để bảo vệ tài khoản.</p>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  loading={loading}
                  disabled={loading}
                  className="w-full mt-2"
                >
                  {loading ? 'Đang xử lý...' : 'Đăng ký'}
                </Button>
              </form>

              <p className="text-center text-sm text-slate-600 mt-6 pt-5 border-t border-slate-100">
                Đã có tài khoản?{' '}
                <Link to="/login" className="text-cyan-700 hover:text-cyan-800 font-semibold">
                  Đăng nhập
                </Link>
              </p>
            </Card>
          </div>
        </div>
      </section>
    </Layout>
  )
}
