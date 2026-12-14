import { FormEvent, useCallback, useEffect, useState } from 'react'
import Badge from './Badge'
import Button from './Button'
import Card from './Card'
import ErrorMessage from './ErrorMessage'
import ModalDialog from './ModalDialog'
import Skeleton from './Skeleton'
import { CheckCircleIcon, ClockIcon, ShieldCheckIcon } from './Icons'
import { useAuth } from '../services/authContext'
import {
  confirmPostAvailabilityApi,
  fetchPostTrustPassportApi,
  grantPostVerificationApi,
  revokePostVerificationApi,
  TrustPassportCategory,
  TrustPassportResponse,
  VerificationType,
} from '../services/postApi'

interface TrustPassportPanelProps {
  postId: number
  isAuthor: boolean
  onUpdated?: () => void
}

const EVIDENCE_OPTIONS = [
  { value: 'OWNERSHIP_DOC', label: 'Hồ sơ sở hữu / quản lý khu trọ' },
  { value: 'ONSITE_INSPECTION', label: 'Kiểm tra thực tế tại địa chỉ' },
  { value: 'UTILITY_BILL_CHECK', label: 'Đối chiếu bảng giá & hóa đơn điện nước mẫu' },
  { value: 'LIVE_VIDEO_CALL', label: 'Xác minh qua Video Call trực tiếp tại phòng' },
  { value: 'PARTNERSHIP_AUTHORIZATION', label: 'Đối chiếu ủy quyền Cộng tác viên hiệu lực' },
]

const STATUS_STYLE: Record<
  TrustPassportCategory['status'],
  { label: string; variant: 'success' | 'neutral' | 'warning' | 'error'; borderClass: string }
> = {
  VERIFIED: {
    label: 'Đã xác minh',
    variant: 'success',
    borderClass: 'border-emerald-200 bg-emerald-50/40',
  },
  UNVERIFIED: {
    label: 'Chưa xác minh',
    variant: 'neutral',
    borderClass: 'border-slate-200 bg-white',
  },
  EXPIRED: {
    label: 'Đã hết hạn hiệu lực',
    variant: 'warning',
    borderClass: 'border-amber-200 bg-amber-50/40',
  },
  REVOKED: {
    label: 'Đã thu hồi nhãn',
    variant: 'error',
    borderClass: 'border-rose-200 bg-rose-50/40',
  },
}

export default function TrustPassportPanel({ postId, isAuthor, onUpdated }: TrustPassportPanelProps) {
  const { user } = useAuth()
  const isAdmin = Boolean(user?.roles?.includes('ADMIN'))

  const [passport, setPassport] = useState<TrustPassportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Author re-confirm room availability state (US-126 / US-128)
  const [confirmingAvail, setConfirmingAvail] = useState(false)

  // Admin grant verification modal state (US-121)
  const [grantOpen, setGrantOpen] = useState(false)
  const [grantType, setGrantType] = useState<VerificationType>('OWNER_IDENTITY')
  const [evidenceType, setEvidenceType] = useState('OWNERSHIP_DOC')
  const [publicSummary, setPublicSummary] = useState('')
  const [evidenceRef, setEvidenceRef] = useState('')
  const [validDays, setValidDays] = useState('90')
  const [grantSubmitting, setGrantSubmitting] = useState(false)
  const [grantError, setGrantError] = useState<string | null>(null)

  // Admin revoke verification modal state (US-122)
  const [revokeTarget, setRevokeTarget] = useState<TrustPassportCategory | null>(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [revokeSubmitting, setRevokeSubmitting] = useState(false)
  const [revokeError, setRevokeError] = useState<string | null>(null)

  const loadPassport = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchPostTrustPassportApi(postId)
      setPassport(data)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải hồ sơ Trust Passport của tin đăng')
    } finally {
      setLoading(false)
    }
  }, [postId])

  useEffect(() => {
    void loadPassport()
  }, [loadPassport])

  async function handleConfirmAvailability() {
    setConfirmingAvail(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await confirmPostAvailabilityApi(postId)
      setPassport(updated)
      setNotice('Đã xác nhận lại tình trạng phòng còn trống và cập nhật thời điểm xác nhận mới nhất.')
      onUpdated?.()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể xác nhận lại tình trạng phòng')
    } finally {
      setConfirmingAvail(false)
    }
  }

  function openGrantModal(defaultType: VerificationType) {
    setGrantType(defaultType)
    setEvidenceType('OWNERSHIP_DOC')
    setPublicSummary('')
    setEvidenceRef('')
    setValidDays('90')
    setGrantError(null)
    setGrantOpen(true)
  }

  async function handleSubmitGrant(e: FormEvent) {
    e.preventDefault()
    setGrantSubmitting(true)
    setGrantError(null)
    try {
      const updated = await grantPostVerificationApi(postId, {
        verificationType: grantType,
        evidenceType,
        publicSummary: publicSummary.trim(),
        evidenceRef: evidenceRef.trim(),
        validDays: Number(validDays) || 90,
      })
      setPassport(updated)
      setGrantOpen(false)
      setNotice('Đã ghi nhận bằng chứng xác minh và cập nhật hồ sơ Trust Passport.')
      onUpdated?.()
    } catch (err: any) {
      setGrantError(err?.response?.data?.error?.message || 'Không thể ghi nhận xác minh')
    } finally {
      setGrantSubmitting(false)
    }
  }

  async function handleSubmitRevoke(e: FormEvent) {
    e.preventDefault()
    if (!revokeTarget?.verificationId) return
    setRevokeSubmitting(true)
    setRevokeError(null)
    try {
      const updated = await revokePostVerificationApi(postId, revokeTarget.verificationId, revokeReason.trim())
      setPassport(updated)
      setRevokeTarget(null)
      setRevokeReason('')
      setNotice('Đã thu hồi nhãn xác minh và thông báo lý do cho tác giả tin đăng.')
      onUpdated?.()
    } catch (err: any) {
      setRevokeError(err?.response?.data?.error?.message || 'Không thể thu hồi nhãn xác minh')
    } finally {
      setRevokeSubmitting(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <div className="space-y-3">
          <Skeleton className="h-7 w-1/2" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </Card>
    )
  }

  if (!passport) {
    return error ? <ErrorMessage message={error} /> : null
  }

  const vac = passport.vacancyConfirmation

  return (
    <Card>
      <div className="space-y-5" id="trust-passport-section">
        {/* Header & Overall Verification Badge (NEVER claims Verified without real active evidence) */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#0F2942] text-cyan-300">
                <ShieldCheckIcon className="w-4 h-4" />
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">Hồ sơ xác minh & Nguồn xác nhận phòng (Trust Passport)</h2>
              <Badge
                label={passport.badgeLabel}
                variant={
                  passport.hasVerifiedBadge
                    ? 'success'
                    : passport.overallState === 'REVOKED_OR_EXPIRED'
                      ? 'warning'
                      : 'neutral'
                }
              />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{passport.policyNote}</p>
          </div>

          {isAdmin && !passport.isDemo && (
            <Button size="sm" onClick={() => openGrantModal('OWNER_IDENTITY')}>
              + Ghi nhận bằng chứng xác minh
            </Button>
          )}
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800"
          >
            {notice}
          </div>
        )}

        {/* US-128: Prominent Stale Confirmation Warning Banner */}
        {vac.isStale && vac.staleWarning && (
          <div
            role="alert"
            data-testid="stale-confirmation-warning"
            className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-xs sm:text-sm text-amber-950 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-amber-900 flex items-center gap-1.5">
                <ClockIcon className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Cảnh báo thông tin phòng quá hạn xác nhận</span>
              </span>
              <Badge label={`Quá hạn (${vac.daysSinceConfirmed} ngày)`} variant="warning" />
            </div>
            <p className="leading-relaxed">{vac.staleWarning}</p>
            {isAuthor && (
              <div className="pt-1">
                <Button size="sm" onClick={() => void handleConfirmAvailability()} loading={confirmingAvail}>
                  Xác nhận phòng hiện vẫn còn trống
                </Button>
              </div>
            )}
          </div>
        )}

        {/* US-126: Vacancy Source & Timestamp Box */}
        <div className="rounded-2xl bg-slate-50/90 border border-slate-200/90 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Nguồn & Thời điểm xác nhận trạng thái phòng</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Nguồn xác nhận gần nhất: <strong className="text-[#0F2942]">{vac.sourceLabel}</strong>
              </p>
            </div>

            {isAuthor && !vac.isStale && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleConfirmAvailability()}
                loading={confirmingAvail}
              >
                Làm mới xác nhận phòng trống
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-white border border-slate-200/80 p-3">
              <p className="text-slate-500">Thời điểm xác nhận</p>
              <p className="font-bold text-slate-900 mt-0.5">
                {new Date(vac.confirmedAt).toLocaleString('vi-VN')}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {vac.daysSinceConfirmed === 0
                  ? 'Vừa xác nhận hôm nay'
                  : `Cách đây ${vac.daysSinceConfirmed} ngày (chu kỳ ${vac.staleThresholdDays} ngày)`}
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200/80 p-3">
              <p className="text-slate-500">Liên kết hồ sơ phòng</p>
              <p className="font-bold text-slate-900 mt-0.5">
                {vac.roomLinked
                  ? `Phòng ${vac.roomNumber}${vac.houseName ? ` · ${vac.houseName}` : ''}`
                  : 'Tin độc lập (chưa gắn mã phòng)'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {vac.roomStatus === 'AVAILABLE'
                  ? 'Hệ thống ghi nhận: Còn trống'
                  : vac.roomStatus
                    ? `Trạng thái phòng: ${vac.roomStatus}`
                    : 'Xác nhận trực tiếp khi xem phòng'}
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200/80 p-3">
              <p className="text-slate-500">Độ mới thông tin</p>
              <p className={`font-bold mt-0.5 ${vac.isStale ? 'text-amber-700' : 'text-emerald-700'}`}>
                {vac.isStale ? 'Cần xác nhận lại' : 'Đang trong hạn tin cậy'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {vac.needsUpdate
                  ? vac.needsUpdateReason || 'Hồ sơ phòng có cập nhật mới'
                  : `Chuẩn kiểm tra ≤ ${vac.staleThresholdDays} ngày`}
              </p>
            </div>
          </div>
        </div>

        {/* US-134: Detailed 4-Category Verification Breakdown */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">
            Chi tiết từng hạng mục xác minh ({passport.activeVerifiedCount}/{passport.totalCategories} hạng mục có hiệu lực)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {passport.categories.map((cat) => {
              const st = STATUS_STYLE[cat.status]
              return (
                <div
                  key={cat.type}
                  data-testid={`trust-cat-${cat.type}`}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${st.borderClass}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {cat.status === 'VERIFIED' ? (
                          <CheckCircleIcon className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : (
                          <ShieldCheckIcon className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="text-sm font-bold text-slate-900">{cat.shortLabel}</span>
                      </div>
                      <Badge label={st.label} variant={st.variant} />
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{cat.description}</p>

                    {cat.status === 'VERIFIED' && (
                      <div className="rounded-xl bg-white/90 border border-emerald-200/80 p-2.5 text-xs space-y-1">
                        <p className="font-semibold text-emerald-900">{cat.publicSummary}</p>
                        <p className="text-[11px] text-slate-600">
                          Bằng chứng: <strong>{cat.evidenceTypeLabel}</strong>
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Người kiểm tra: <strong>{cat.verifierName}</strong> · Ngày:{' '}
                          {cat.verifiedAt ? new Date(cat.verifiedAt).toLocaleDateString('vi-VN') : ''} · Hiệu lực đến:{' '}
                          {cat.expiresAt ? new Date(cat.expiresAt).toLocaleDateString('vi-VN') : ''}
                        </p>
                        {isAdmin && cat.evidenceRef && (
                          <p className="text-[11px] text-cyan-900 bg-cyan-50 border border-cyan-200 rounded-lg px-2 py-1 mt-1">
                            Mã đối chiếu nội bộ (Admin): <strong>{cat.evidenceRef}</strong>
                          </p>
                        )}
                      </div>
                    )}

                    {(cat.status === 'REVOKED' || cat.status === 'EXPIRED') && (
                      <div className="rounded-xl bg-white/90 border border-rose-200/80 p-2.5 text-xs space-y-1">
                        <p className="font-semibold text-rose-900">
                          Lý do không còn hiệu lực: {cat.revokedReason || 'Đã hết thời hạn xác minh'}
                        </p>
                        {cat.revokedAt && (
                          <p className="text-[11px] text-slate-500">
                            Thời điểm thu hồi/hết hạn: {new Date(cat.revokedAt).toLocaleString('vi-VN')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {isAdmin && !passport.isDemo && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/60">
                      <button
                        type="button"
                        onClick={() => openGrantModal(cat.type)}
                        className="text-xs font-bold text-cyan-800 hover:underline"
                      >
                        {cat.status === 'VERIFIED' ? 'Cập nhật bằng chứng mới' : '+ Cấp xác minh hạng mục này'}
                      </button>
                      {cat.status === 'VERIFIED' && cat.verificationId && (
                        <button
                          type="button"
                          onClick={() => {
                            setRevokeTarget(cat)
                            setRevokeReason('')
                            setRevokeError(null)
                          }}
                          className="text-xs font-bold text-rose-700 hover:underline ml-auto"
                        >
                          Thu hồi nhãn
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* US-121: Admin Grant Verification Modal */}
      <ModalDialog
        isOpen={grantOpen}
        title="Ghi nhận bằng chứng xác minh (Trust Passport)"
        onClose={() => setGrantOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmitGrant(e)} className="space-y-4">
          {grantError && <ErrorMessage message={grantError} />}

          <div className="form-group">
            <label htmlFor="tp-vtype" className="label">
              Hạng mục xác minh *
            </label>
            <select
              id="tp-vtype"
              value={grantType}
              onChange={(e) => setGrantType(e.target.value as VerificationType)}
              className="input-field"
            >
              {passport.categories.map((c) => (
                <option key={c.type} value={c.type}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="tp-etype" className="label">
              Loại bằng chứng đã đối chiếu *
            </label>
            <select
              id="tp-etype"
              value={evidenceType}
              onChange={(e) => setEvidenceType(e.target.value)}
              className="input-field"
            >
              {EVIDENCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="tp-summary" className="label">
              Tóm tắt kết quả xác minh hiển thị công khai (không ghi CCCD/SĐT) *
            </label>
            <textarea
              id="tp-summary"
              rows={2}
              value={publicSummary}
              onChange={(e) => setPublicSummary(e.target.value)}
              placeholder="Ví dụ: Đã đối chiếu giấy chứng nhận quyền quản lý khu trọ và kiểm tra phòng thực tế qua video."
              className="input-field"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="tp-ref" className="label">
              Mã hồ sơ / Ghi chú bằng chứng lưu nội bộ (chỉ Admin xem) *
            </label>
            <input
              id="tp-ref"
              type="text"
              value={evidenceRef}
              onChange={(e) => setEvidenceRef(e.target.value)}
              placeholder="Ví dụ: BB-XM-2026-014 · Biên bản kiểm tra ngày 14/12/2026"
              className="input-field"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="tp-days" className="label">
              Thời hạn hiệu lực (ngày, tự động thu hồi khi hết hạn) *
            </label>
            <input
              id="tp-days"
              type="number"
              min={1}
              max={365}
              value={validDays}
              onChange={(e) => setValidDays(e.target.value)}
              className="input-field"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setGrantOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" loading={grantSubmitting}>
              Xác nhận & Cấp nhãn
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* US-122: Admin Revoke Verification Modal */}
      <ModalDialog
        isOpen={Boolean(revokeTarget)}
        title={`Thu hồi nhãn: ${revokeTarget?.shortLabel || ''}`}
        onClose={() => setRevokeTarget(null)}
      >
        <form onSubmit={(e) => void handleSubmitRevoke(e)} className="space-y-4">
          {revokeError && <ErrorMessage message={revokeError} />}
          <p className="text-xs text-slate-600">
            Nhãn xác minh sẽ bị gỡ ngay khỏi trang tìm phòng và chi tiết tin đăng; hệ thống lưu nhật ký Audit và gửi thông báo lý do cho người đăng tin.
          </p>
          <div className="form-group">
            <label htmlFor="tp-revoke-reason" className="label">
              Lý do thu hồi nhãn xác minh *
            </label>
            <textarea
              id="tp-revoke-reason"
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Ví dụ: Phát hiện thông tin giá điện hoặc hình ảnh hiện trạng không còn khớp với biên bản kiểm tra."
              className="input-field"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRevokeTarget(null)}>
              Đóng
            </Button>
            <Button type="submit" loading={revokeSubmitting}>
              Xác nhận thu hồi
            </Button>
          </div>
        </form>
      </ModalDialog>
    </Card>
  )
}
