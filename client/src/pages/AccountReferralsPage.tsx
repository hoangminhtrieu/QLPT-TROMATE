import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge from '../components/Badge'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import CtvPartnershipsTab from '../components/CtvPartnershipsTab'
import { useAuth } from '../services/authContext'
import { normalizeFrontendRoles } from '../services/accountCenterApi'
import { fetchMyPosts, MarketplacePost } from '../services/postApi'
import { fetchReferralLeadsApi, ReferralLeadItem } from '../services/syncApi'

export default function AccountReferralsPage() {
  const auth = useAuth()
  const roles = normalizeFrontendRoles(auth.user?.roles)
  const isLandlord = auth.activeRole === 'LANDLORD' || (!roles.includes('COLLABORATOR') && roles.includes('LANDLORD'))

  const [leads, setLeads] = useState<ReferralLeadItem[]>([])
  const [referralPosts, setReferralPosts] = useState<MarketplacePost[]>([])
  const [leadStatusFilter, setLeadStatusFilter] = useState('')
  const [commissionFilter, setCommissionFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const loadOverview = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [leadList, myPosts] = await Promise.all([
        fetchReferralLeadsApi().catch(() => []),
        fetchMyPosts().catch(() => []),
      ])
      setLeads(leadList)
      setReferralPosts(myPosts.filter((p) => Boolean(p.referralCode)))
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải dữ liệu giới thiệu & cộng tác viên')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const summary = useMemo(() => {
    let converted = 0
    let unpaidAmount = 0
    let pendingConfirmAmount = 0
    let paidAmount = 0
    for (const l of leads) {
      if (l.status === 'CONVERTED') converted += 1
      const amt = Number(l.commissionAmount || 0)
      if (l.commissionStatus === 'PAID') paidAmount += amt
      else if (l.commissionStatus === 'PENDING_CONFIRMATION') pendingConfirmAmount += amt
      else unpaidAmount += amt
    }
    return {
      totalLeads: leads.length,
      converted,
      unpaidAmount,
      pendingConfirmAmount,
      paidAmount,
    }
  }, [leads])

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      if (leadStatusFilter && l.status !== leadStatusFilter) return false
      if (commissionFilter && l.commissionStatus !== commissionFilter) return false
      return true
    })
  }, [leads, leadStatusFilter, commissionFilter])

  async function copyReferralLink(post: MarketplacePost) {
    if (!post.referralCode) return
    const url = `${window.location.origin}/posts/${post.id}?ref=${encodeURIComponent(post.referralCode)}`
    try {
      await navigator.clipboard?.writeText(url)
      setCopiedCode(post.referralCode)
      setTimeout(() => setCopiedCode(null), 2500)
    } catch {
      setCopiedCode(post.referralCode)
    }
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Giới thiệu & Cộng tác viên' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-7">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Giới thiệu & Cộng tác viên (CTV)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Quản lý liên kết khu trọ, mã giới thiệu bài đăng (`referralCode`), lịch sử khách liên hệ (lead) và đối soát hoa hồng minh bạch.
          </p>
        </div>

        {error && <ErrorMessage message={error} />}

        {/* Real Commission & Lead Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tổng lượt khách (Lead)</p>
            {loading ? (
              <Skeleton height={28} width="60%" />
            ) : (
              <>
                <p className="text-2xl font-extrabold text-[#0F2942] mt-1">{summary.totalLeads}</p>
                <p className="text-xs text-slate-500 mt-0.5">{summary.converted} khách đã chốt thuê</p>
              </>
            )}
          </Card>

          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Hoa hồng chưa thanh toán</p>
            {loading ? (
              <Skeleton height={28} width="70%" />
            ) : (
              <>
                <p className="text-2xl font-extrabold text-amber-700 mt-1">
                  {summary.unpaidAmount.toLocaleString('vi-VN')} đ
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Trạng thái mặc định: UNPAID</p>
              </>
            )}
          </Card>

          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Chờ đối soát</p>
            {loading ? (
              <Skeleton height={28} width="70%" />
            ) : (
              <>
                <p className="text-2xl font-extrabold text-cyan-700 mt-1">
                  {summary.pendingConfirmAmount.toLocaleString('vi-VN')} đ
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Không tự động chuyển sang PAID</p>
              </>
            )}
          </Card>

          <Card className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Hoa hồng đã thanh toán</p>
            {loading ? (
              <Skeleton height={28} width="70%" />
            ) : (
              <>
                <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                  {summary.paidAmount.toLocaleString('vi-VN')} đ
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Đã được chủ trọ xác nhận PAID</p>
              </>
            )}
          </Card>
        </div>

        {/* Active Referral Codes Section (CTV Referral Links) */}
        <Card title={`Mã giới thiệu bài đăng của tôi (${referralPosts.length})`}>
          {loading ? (
            <Skeleton height={64} width="100%" />
          ) : referralPosts.length === 0 ? (
            <EmptyState
              title="Chưa có bài đăng gắn mã giới thiệu"
              description="Khi Cộng tác viên đăng bài từ Nguồn phòng được cấp phép bên dưới, hệ thống tự sinh mã referralCode duy nhất để ghi nhận khách hàng."
            />
          ) : (
            <div className="divide-y divide-slate-200">
              {referralPosts.map((p) => (
                <div key={p.id} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge label={p.referralCode || ''} variant="cyan" />
                      <Link
                        to={`/posts/${p.id}`}
                        className="text-sm font-bold text-slate-900 hover:text-cyan-700 truncate"
                      >
                        {p.title}
                      </Link>
                    </div>
                    <p className="text-xs text-slate-500">{p.location}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void copyReferralLink(p)}>
                    {copiedCode === p.referralCode ? '✓ Đã sao chép link giới thiệu' : 'Sao chép link giới thiệu'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Filtered Referral Lead History Table */}
        <Card title={`Bộ lọc lịch sử Lead giới thiệu (${filteredLeads.length})`}>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <select
                aria-label="Lọc trạng thái tiếp khách"
                value={leadStatusFilter}
                onChange={(e) => setLeadStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
              >
                <option value="">Tất cả trạng thái Lead</option>
                <option value="NEW">Mới gửi (NEW)</option>
                <option value="CONTACTED">Đã liên hệ (CONTACTED)</option>
                <option value="VIEWED">Đã đi xem phòng (VIEWED)</option>
                <option value="CONVERTED">Đã chốt hợp đồng (CONVERTED)</option>
                <option value="CANCELLED">Đã hủy (CANCELLED)</option>
              </select>

              <select
                aria-label="Lọc trạng thái hoa hồng"
                value={commissionFilter}
                onChange={(e) => setCommissionFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
              >
                <option value="">Mọi trạng thái hoa hồng</option>
                <option value="UNPAID">Chưa thanh toán (UNPAID)</option>
                <option value="PENDING_CONFIRMATION">Chờ xác nhận (PENDING_CONFIRMATION)</option>
                <option value="PAID">Đã thanh toán (PAID)</option>
              </select>
            </div>

            {filteredLeads.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500 py-2">
                Chưa có bản ghi khách giới thiệu nào khớp bộ lọc hiện tại.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Mã Ref</th>
                      <th className="py-2 pr-3 font-semibold">Khách hàng</th>
                      <th className="py-2 pr-3 font-semibold">Bài đăng / Phòng</th>
                      <th className="py-2 pr-3 font-semibold">Trạng thái Lead</th>
                      <th className="py-2 pr-3 font-semibold">Hoa hồng</th>
                      <th className="py-2 font-semibold">Đối soát</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLeads.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2.5 pr-3 font-mono text-xs font-bold text-cyan-800">
                          {l.referralCode}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900">{l.seekerName}</div>
                          <div className="text-xs text-slate-500">{l.seekerContact}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <Link to={`/posts/${l.postId}`} className="font-medium text-slate-800 hover:underline">
                            {l.postTitle}
                          </Link>
                          {l.houseName && (
                            <div className="text-xs text-slate-500">
                              {l.houseName} {l.roomNumber ? `· P.${l.roomNumber}` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge
                            label={l.status}
                            variant={l.status === 'CONVERTED' ? 'success' : l.status === 'CANCELLED' ? 'error' : 'neutral'}
                          />
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {l.commissionAmount !== null
                            ? `${Number(l.commissionAmount).toLocaleString('vi-VN')} đ`
                            : 'Chưa chốt mức'}
                        </td>
                        <td className="py-2.5">
                          <Badge
                            label={l.commissionStatus}
                            variant={
                              l.commissionStatus === 'PAID'
                                ? 'success'
                                : l.commissionStatus === 'PENDING_CONFIRMATION'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        {/* Full Interactive Partnership Management (Invite, Accept, Room Pool, Update Lead Commission) */}
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            Quản lý hợp tác Khu trọ & Cập nhật đối soát trực tiếp
          </h2>
          <CtvPartnershipsTab isLandlord={isLandlord} onPostCreated={() => void loadOverview()} />
        </div>
      </div>
    </Layout>
  )
}
