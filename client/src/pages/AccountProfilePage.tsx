import { FormEvent, useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import { useAuth } from '../services/authContext'
import {
  changePasswordApi,
  fetchSessionsApi,
  normalizeFrontendRoles,
  revokeAllSessionsApi,
  revokeSessionApi,
  ROLE_META,
  updateProfileApi,
  UserSessionItem,
} from '../services/accountCenterApi'

const AVATAR_PRESETS = [
  { label: 'Mặc định (Chữ cái tên)', url: '' },
  { label: 'Ảnh đại diện Khu căn hộ', url: '/images/hero-residence.jpg' },
  { label: 'Ảnh đại diện Studio hiện đại', url: '/images/room-studio.jpg' },
  { label: 'Ảnh đại diện Căn hộ mini', url: '/images/cat-mini-apt.jpg' },
  { label: 'Ảnh đại diện Loft gác lửng', url: '/images/room-loft.jpg' },
]

export default function AccountProfilePage() {
  const navigate = useNavigate()
  const auth = useAuth()
  const { user, refreshUser, accountDarkSurface, toggleAccountDarkSurface } = auth

  const [activeTab, setActiveTab] = useState<'profile' | 'password' | 'sessions' | 'preferences'>('profile')

  // Profile form state
  const [fullName, setFullName] = useState(user?.fullName || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '')
  const [savingProfile, setSavingProfile] = useState(false)

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [revokeOthersOnPwd, setRevokeOthersOnPwd] = useState(true)
  const [savingPwd, setSavingPwd] = useState(false)

  // Sessions state
  const [sessions, setSessions] = useState<UserSessionItem[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '')
      setPhone(user.phone || '')
      setAvatarUrl(user.avatarUrl || '')
    }
  }, [user])

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true)
    try {
      const list = await fetchSessionsApi()
      setSessions(list)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách phiên đăng nhập')
    } finally {
      setLoadingSessions(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'sessions') {
      void loadSessions()
    }
  }, [activeTab, loadSessions])

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setSavingProfile(true)
    try {
      await updateProfileApi({
        fullName: fullName.trim(),
        phone: phone.trim() === '' ? null : phone.trim(),
        avatarUrl: avatarUrl.trim(),
      })
      await refreshUser()
      setNotice('Đã lưu thông tin hồ sơ tài khoản thành công.')
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Cập nhật hồ sơ thất bại')
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu mới nhập lại không khớp.')
      return
    }
    setSavingPwd(true)
    try {
      await changePasswordApi({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOthersOnPwd,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice(
        revokeOthersOnPwd
          ? 'Đổi mật khẩu thành công và đã đăng xuất các thiết bị khác.'
          : 'Đổi mật khẩu thành công.'
      )
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể đổi mật khẩu')
    } finally {
      setSavingPwd(false)
    }
  }

  async function handleRevokeOne(sessionId: string, isCurrent: boolean) {
    setError(null)
    setNotice(null)
    setRevokingId(sessionId)
    try {
      await revokeSessionApi(sessionId)
      if (isCurrent) {
        await refreshUser()
        navigate('/login', { replace: true })
        return
      }
      setNotice('Đã thu hồi phiên đăng nhập được chọn.')
      await loadSessions()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể thu hồi phiên đăng nhập')
    } finally {
      setRevokingId(null)
    }
  }

  async function handleRevokeAll() {
    setError(null)
    setNotice(null)
    setRevokingId('ALL')
    try {
      await revokeAllSessionsApi()
      await refreshUser()
      navigate('/login', { replace: true })
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể đăng xuất toàn bộ phiên')
      setRevokingId(null)
    }
  }

  const userRoles = normalizeFrontendRoles(user?.roles)

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Quản lý tài khoản' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Quản lý tài khoản</h1>
          <p className="text-sm text-slate-600 mt-1">
            Cập nhật thông tin cá nhân, ảnh đại diện, số điện thoại liên hệ, mật khẩu và kiểm soát các thiết bị đang đăng nhập.
          </p>
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800"
          >
            {notice}
          </div>
        )}

        {/* Account Summary Strip */}
        <Card className="!p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-cyan-400"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[#0F2942] text-white font-extrabold text-lg flex items-center justify-center">
                  {(user?.fullName?.[0] || 'T').toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-base sm:text-lg font-bold text-slate-900">{user?.fullName}</p>
                <p className="text-xs text-slate-500">
                  Mã tài khoản #{user?.id} · Email: <strong className="text-slate-700">{user?.email}</strong>
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {userRoles.map((r) => (
                    <Badge
                      key={r}
                      label={ROLE_META[r]?.shortLabel || r}
                      variant={ROLE_META[r]?.badgeVariant || 'neutral'}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { key: 'profile', label: 'Hồ sơ & Liên hệ' },
            { key: 'password', label: 'Đổi mật khẩu' },
            { key: 'sessions', label: 'Phiên đăng nhập' },
            { key: 'preferences', label: 'Cài đặt giao diện & Vai trò' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setError(null)
                setNotice(null)
                setActiveTab(tab.key as any)
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                activeTab === tab.key
                  ? 'bg-[#0F2942] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: PROFILE */}
        {activeTab === 'profile' && (
          <Card title="Thông tin hồ sơ cá nhân">
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="form-group">
                  <label htmlFor="acc-email" className="label">
                    Địa chỉ Email đăng nhập
                  </label>
                  <input
                    id="acc-email"
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="input-field bg-slate-100 text-slate-500 cursor-not-allowed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Email định danh tài khoản không thay đổi trực tiếp để bảo toàn hợp đồng & hóa đơn.
                  </p>
                </div>

                <div className="form-group">
                  <label htmlFor="acc-fullname" className="label">
                    Họ và tên hiển thị *
                  </label>
                  <input
                    id="acc-fullname"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="form-group">
                  <label htmlFor="acc-phone" className="label">
                    Số điện thoại liên hệ
                  </label>
                  <input
                    id="acc-phone"
                    type="tel"
                    maxLength={15}
                    placeholder="VD: 0901234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Chỉ hiển thị cho chủ trọ / khách thuê liên quan theo quy tắc bảo mật dữ liệu.
                  </p>
                </div>

                <div className="form-group">
                  <label htmlFor="acc-avatar-preset" className="label">
                    Chọn nhanh ảnh đại diện mẫu
                  </label>
                  <select
                    id="acc-avatar-preset"
                    value={AVATAR_PRESETS.some((p) => p.url === avatarUrl) ? avatarUrl : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') setAvatarUrl(e.target.value)
                    }}
                    className="input-field"
                  >
                    {AVATAR_PRESETS.map((p) => (
                      <option key={p.label} value={p.url}>
                        {p.label}
                      </option>
                    ))}
                    <option value="__custom__">Đường dẫn URL ảnh tùy chỉnh</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="acc-avatar-url" className="label">
                  Đường dẫn ảnh đại diện (http/https hoặc /images/*.jpg, .png, .webp)
                </label>
                <input
                  id="acc-avatar-url"
                  type="text"
                  maxLength={500}
                  placeholder="https://example.com/avatar.png hoặc /images/hero-residence.jpg"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" loading={savingProfile}>
                  Lưu thay đổi hồ sơ
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* TAB 2: CHANGE PASSWORD */}
        {activeTab === 'password' && (
          <Card title="Đổi mật khẩu đăng nhập">
            <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-4 max-w-lg">
              <div className="form-group">
                <label htmlFor="pwd-current" className="label">
                  Mật khẩu hiện tại *
                </label>
                <input
                  id="pwd-current"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="form-group">
                <label htmlFor="pwd-new" className="label">
                  Mật khẩu mới (tối thiểu 8 ký tự) *
                </label>
                <input
                  id="pwd-new"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="form-group">
                <label htmlFor="pwd-confirm" className="label">
                  Nhập lại mật khẩu mới *
                </label>
                <input
                  id="pwd-confirm"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-field"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={revokeOthersOnPwd}
                  onChange={(e) => setRevokeOthersOnPwd(e.target.checked)}
                  className="rounded border-slate-300 text-cyan-600"
                />
                <span>Đồng thời đăng xuất khỏi tất cả các trình duyệt / thiết bị khác</span>
              </label>

              <div className="pt-2">
                <Button type="submit" loading={savingPwd}>
                  Cập nhật mật khẩu mới
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* TAB 3: ACTIVE SESSIONS */}
        {activeTab === 'sessions' && (
          <Card title="Các phiên đăng nhập đang hoạt động">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-slate-600">
                  Mỗi phiên thu hồi sẽ vô hiệu hóa ngay lập tức JWT tương ứng trên máy chủ (US-019).
                </p>
                {sessions.length > 0 && (
                  <Button
                    variant="danger"
                    size="sm"
                    loading={revokingId === 'ALL'}
                    onClick={() => void handleRevokeAll()}
                  >
                    Đăng xuất mọi thiết bị
                  </Button>
                )}
              </div>

              {loadingSessions ? (
                <div className="space-y-2.5">
                  <Skeleton height={64} width="100%" />
                  <Skeleton height={64} width="100%" />
                </div>
              ) : sessions.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">Không tìm thấy phiên đăng nhập hoạt động nào.</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 bg-white flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 truncate max-w-md">
                            {s.userAgent || 'Trình duyệt Web'}
                          </p>
                          {s.isCurrent && <Badge label="Thiết bị này" variant="success" />}
                        </div>
                        <p className="text-xs text-slate-500">
                          IP: {s.ipAddress || 'Local'} · Đăng nhập: {new Date(s.createdAt).toLocaleString('vi-VN')} · Hết hạn:{' '}
                          {new Date(s.expiresAt).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={s.isCurrent ? 'secondary' : 'danger'}
                        loading={revokingId === s.id}
                        onClick={() => void handleRevokeOne(s.id, s.isCurrent)}
                      >
                        {s.isCurrent ? 'Đăng xuất phiên này' : 'Thu hồi quyền'}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        )}

        {/* TAB 4: ACCOUNT SETTINGS & MULTI-ROLE CONTEXT */}
        {activeTab === 'preferences' && (
          <Card title="Cài đặt không gian làm việc & Đa vai trò">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-sm font-bold text-slate-900">Giao diện thanh điều hướng Account Center</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chuyển đổi giữa thanh điều hướng nền sáng tiêu chuẩn và nền tối Navy độ tương phản cao.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={toggleAccountDarkSurface}>
                  {accountDarkSurface ? 'Đang dùng Nền tối Navy (Chuyển sang Sáng)' : 'Đang dùng Nền sáng (Chuyển sang Tối Navy)'}
                </Button>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-bold text-slate-900">
                  Các vai trò đã được hệ thống xác thực cho tài khoản ({userRoles.length})
                </p>
                <p className="text-xs text-slate-500">
                  Mỗi quyền hạn đều được máy chủ kiểm tra độc lập qua token phiên đăng nhập và cơ sở dữ liệu.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {userRoles.map((r) => {
                    const active = auth.activeRole === r
                    return (
                      <div
                        key={r}
                        className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
                          active ? 'border-cyan-400 bg-cyan-50/50' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">{ROLE_META[r]?.label || r}</p>
                          <p className="text-xs text-slate-600">{ROLE_META[r]?.tagline}</p>
                        </div>
                        {active ? (
                          <Badge label="Đang chọn" variant="cyan" />
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => auth.setActiveRole(r)}>
                            Chuyển sang
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>
    </Layout>
  )
}
