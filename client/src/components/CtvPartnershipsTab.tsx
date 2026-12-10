import { FormEvent, useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import Badge from './Badge'
import Button from './Button'
import Card from './Card'
import EmptyState from './EmptyState'
import ErrorMessage from './ErrorMessage'
import Skeleton from './Skeleton'
import {
  acceptPartnershipApi,
  fetchCollaboratorPoolApi,
  fetchPartnershipsApi,
  fetchReferralLeadsApi,
  inviteCollaboratorApi,
  PartnershipItem,
  PoolRoomItem,
  publishCtvReferralPostApi,
  ReferralLeadItem,
  revokePartnershipApi,
  updateReferralLeadApi,
} from '../services/syncApi'

interface Props {
  isLandlord: boolean
  onPostCreated?: () => void
}

interface OwnedHouseOption {
  id: number
  name: string
  address: string
}

const PARTNERSHIP_BADGE: Record<string, { label: string; variant: 'warning' | 'success' | 'error' }> = {
  INVITED: { label: 'Đã mời (chờ xác nhận)', variant: 'warning' },
  ACTIVE: { label: 'Đang hợp tác', variant: 'success' },
  REVOKED: { label: 'Đã thu hồi', variant: 'error' },
}

export default function CtvPartnershipsTab({ isLandlord, onPostCreated }: Props) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [asLandlord, setAsLandlord] = useState<PartnershipItem[]>([])
  const [asCtv, setAsCtv] = useState<PartnershipItem[]>([])
  const [poolRooms, setPoolRooms] = useState<PoolRoomItem[]>([])
  const [leads, setLeads] = useState<ReferralLeadItem[]>([])
  const [houses, setHouses] = useState<OwnedHouseOption[]>([])

  // Invite form
  const [inviteHouseId, setInviteHouseId] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviting, setInviting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [pRes, poolRes, leadsRes, housesRes] = await Promise.all([
        fetchPartnershipsApi(),
        fetchCollaboratorPoolApi(),
        fetchReferralLeadsApi(),
        isLandlord
          ? axios.get<{ data: { houses?: OwnedHouseOption[]; items?: OwnedHouseOption[] } | OwnedHouseOption[] }>('/api/v1/houses').catch(() => null)
          : Promise.resolve(null),
      ])
      setAsLandlord(pRes.asLandlord)
      setAsCtv(pRes.asCtv)
      setPoolRooms(poolRes)
      setLeads(leadsRes)
      if (housesRes?.data?.data) {
        const raw = housesRes.data.data
        const list = Array.isArray(raw) ? raw : raw.houses || raw.items || []
        setHouses(list)
        if (list.length > 0 && !inviteHouseId) setInviteHouseId(String(list[0].id))
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải dữ liệu cộng tác viên')
    } finally {
      setLoading(false)
    }
  }, [isLandlord, inviteHouseId])

  useEffect(() => {
    void load()
  }, [load])

  async function handleInvite(e: FormEvent) {
    e.preventDefault()
    if (!inviteHouseId || !inviteEmail.trim()) return
    setInviting(true)
    setError(null)
    setNotice(null)
    try {
      await inviteCollaboratorApi(Number(inviteHouseId), inviteEmail.trim())
      setInviteEmail('')
      setNotice('Đã gửi lời mời hợp tác CTV (trạng thái INVITED).')
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể gửi lời mời CTV')
    } finally {
      setInviting(false)
    }
  }

  async function runAction(fn: () => Promise<unknown>, okMsg: string) {
    setError(null)
    setNotice(null)
    try {
      await fn()
      setNotice(okMsg)
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Thao tác thất bại')
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && <ErrorMessage message={error} />}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
          {notice}
        </div>
      )}

      {/* LANDLORD SECTION: Invite & manage CTV partnerships (US-097) */}
      {isLandlord && (
        <Card>
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">Mời Cộng tác viên liên kết khu trọ</h2>
            <p className="text-xs text-slate-600">
              CTV được chấp nhận chỉ xem trường công khai của phòng còn trống — tuyệt đối không lộ số liệu tài chính hay hợp đồng.
            </p>
            <form onSubmit={(e) => void handleInvite(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5 form-group">
                <label htmlFor="ctv-house" className="label">Khu trọ</label>
                <select
                  id="ctv-house"
                  value={inviteHouseId}
                  onChange={(e) => setInviteHouseId(e.target.value)}
                  className="input-field"
                  required
                >
                  {houses.map((h) => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5 form-group">
                <label htmlFor="ctv-email" className="label">Email tài khoản CTV</label>
                <input
                  id="ctv-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="ctv@example.com"
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" loading={inviting} className="w-full">Mời CTV</Button>
              </div>
            </form>

            {asLandlord.length > 0 && (
              <div className="divide-y divide-slate-100 border-t border-slate-200 pt-2">
                {asLandlord.map((p) => {
                  const st = PARTNERSHIP_BADGE[p.status] || { label: p.status, variant: 'warning' as const }
                  return (
                    <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-bold text-slate-900">
                          {p.user?.fullName || `CTV #${p.userId}`} ({p.user?.email})
                        </p>
                        <p className="text-xs text-slate-500">Khu trọ: {p.house.name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge label={st.label} variant={st.variant} />
                        {p.status !== 'REVOKED' && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => void runAction(() => revokePartnershipApi(p.id), 'Đã thu hồi liên kết CTV.')}
                          >
                            Thu hồi
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* CTV SECTION: Pending invites & Authorized Room Pool (US-097, US-098, US-099) */}
      {asCtv.length > 0 && (
        <Card title="Lời mời & Liên kết khu trọ của tôi">
          <div className="divide-y divide-slate-100">
            {asCtv.map((p) => {
              const st = PARTNERSHIP_BADGE[p.status] || { label: p.status, variant: 'warning' as const }
              return (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">{p.house.name}</p>
                    <p className="text-xs text-slate-500">{p.house.address}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge label={st.label} variant={st.variant} />
                    {p.status === 'INVITED' && (
                      <Button
                        size="sm"
                        onClick={() => void runAction(() => acceptPartnershipApi(p.id), 'Đã chấp nhận hợp tác khu trọ.')}
                      >
                        Chấp nhận
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {poolRooms.length > 0 && (
        <Card title={`Kho nguồn phòng được cấp quyền (${poolRooms.length} phòng) (US-098 & US-099)`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {poolRooms.map((r) => (
              <div key={r.roomId} className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Phòng {r.roomNumber} · {r.houseName}</span>
                  <Badge label="AVAILABLE" variant="success" />
                </div>
                <p className="text-sm font-semibold text-[#0F2942]">
                  {r.monthlyRent.toLocaleString('vi-VN')} đ/tháng · {r.area ?? '—'} m²
                </p>
                <p className="text-xs text-slate-600">{r.houseAddress}</p>
                <Button
                  size="sm"
                  onClick={() =>
                    void runAction(async () => {
                      await publishCtvReferralPostApi(r.roomId)
                      onPostCreated?.()
                    }, `Đã đăng bài kèm mã giới thiệu duy nhất cho phòng ${r.roomNumber}.`)
                  }
                >
                  Đăng bài kèm mã giới thiệu
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* REFERRAL HISTORY TABLE (US-100) */}
      <Card>
        <h2 className="text-base font-bold text-slate-900 mb-3">Lịch sử giới thiệu & Lead CTV ({leads.length})</h2>
        {leads.length === 0 ? (
          <EmptyState
            title="Chưa có lượt giới thiệu nào"
            description="Khi người tìm trọ gửi liên hệ từ bài đăng có mã giới thiệu của CTV, lịch sử sẽ hiển thị tại đây (hoa hồng không tự động đánh dấu đã trả)."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Mã giới thiệu</th>
                  <th className="py-2 pr-3">Khách & Liên hệ</th>
                  <th className="py-2 pr-3">Phòng / CTV</th>
                  <th className="py-2 pr-3">Trạng thái Lead</th>
                  <th className="py-2">Hoa hồng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                      {new Date(l.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-bold text-cyan-800">
                      <Link to={`/posts/${l.postId}`} className="hover:underline">{l.referralCode}</Link>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-900">{l.seekerName}</p>
                      <p className="text-xs text-slate-500">{l.seekerContact}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-800">{l.houseName} · {l.roomNumber}</p>
                      <p className="text-xs text-slate-500">CTV: {l.ctvName}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      {isLandlord ? (
                        <select
                          aria-label={`Trạng thái lead ${l.id}`}
                          value={l.status}
                          onChange={(e) =>
                            void runAction(
                              () => updateReferralLeadApi(l.id, { status: e.target.value }),
                              'Đã cập nhật trạng thái lead (hoa hồng vẫn chờ xác nhận riêng).'
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="NEW">NEW</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="VIEWED">VIEWED</option>
                          <option value="CONVERTED">CONVERTED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      ) : (
                        <Badge label={l.status} variant="cyan" />
                      )}
                    </td>
                    <td className="py-2.5">
                      <Badge
                        label={l.commissionStatus}
                        variant={l.commissionStatus === 'PAID' ? 'success' : 'warning'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
