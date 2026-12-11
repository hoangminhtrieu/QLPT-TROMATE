import { FormEvent, useCallback, useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import { useAuth } from '../services/authContext'
import {
  createMaintenanceApi,
  fetchMaintenanceApi,
  fetchMyContractsApi,
  MaintenanceItem,
  TenantContractOption,
  updateMaintenanceApi,
} from '../services/opsApi'

const STATUS_BADGE: Record<string, { label: string; variant: 'info' | 'warning' | 'success' }> = {
  OPEN: { label: 'Mới gửi (OPEN)', variant: 'info' },
  IN_PROGRESS: { label: 'Đang xử lý', variant: 'warning' },
  RESOLVED: { label: 'Đã xử lý', variant: 'success' },
}

export default function MaintenancePage() {
  const { user } = useAuth()
  const rawRoles = user?.roles as string[] | string | undefined
  const roles = Array.isArray(rawRoles) ? rawRoles : String(rawRoles || '').split(',').map((r) => r.trim())
  const isTenant = roles.includes('TENANT')

  const [items, setItems] = useState<MaintenanceItem[]>([])
  const [contracts, setContracts] = useState<TenantContractOption[]>([])
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [contractId, setContractId] = useState('')
  const [description, setDescription] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [saving, setSaving] = useState(false)

  const [updating, setUpdating] = useState<{ item: MaintenanceItem; status: string } | null>(null)
  const [note, setNote] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, mine] = await Promise.all([
        fetchMaintenanceApi(filter || undefined),
        isTenant ? fetchMyContractsApi().catch(() => []) : Promise.resolve([]),
      ])
      setItems(list)
      const active = mine.filter((c) => c.status === 'ACTIVE')
      setContracts(active)
      if (active.length > 0) setContractId((cur) => cur || String(active[0].id))
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải yêu cầu bảo trì')
    } finally {
      setLoading(false)
    }
  }, [filter, isTenant])

  useEffect(() => {
    void load()
  }, [load])

  async function submitTicket(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await createMaintenanceApi({
        contractId: Number(contractId),
        description: description.trim(),
        photos: photoUrl.trim() ? [photoUrl.trim()] : undefined,
      })
      setNotice('Đã gửi yêu cầu bảo trì tới chủ trọ.')
      setFormOpen(false)
      setDescription('')
      setPhotoUrl('')
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể gửi yêu cầu bảo trì')
    } finally {
      setSaving(false)
    }
  }

  async function submitUpdate(e: FormEvent) {
    e.preventDefault()
    if (!updating) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await updateMaintenanceApi(updating.item.id, updating.status, note.trim() || undefined)
      setNotice('Đã cập nhật tiến độ xử lý sự cố (ghi nhận người xử lý).')
      setUpdating(null)
      setNote('')
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể cập nhật tiến độ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Layout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Bảo trì & sự cố</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {isTenant ? 'Báo sự cố cho phòng đang thuê và theo dõi tiến độ.' : 'Theo dõi và cập nhật tiến độ xử lý sự cố của khách thuê.'}
            </p>
          </div>
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="mt-filter">Lọc trạng thái</label>
            <select
              id="mt-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Mọi trạng thái</option>
              <option value="OPEN">OPEN</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
            {isTenant && (
              <Button onClick={() => setFormOpen(true)} disabled={contracts.length === 0}>
                + Gửi yêu cầu bảo trì
              </Button>
            )}
          </div>
        </div>

        {isTenant && !loading && contracts.length === 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            Bạn chưa có hợp đồng đang hiệu lực nên chưa thể gửi yêu cầu bảo trì.
          </p>
        )}
        {error && <ErrorMessage message={error} />}
        {notice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
            {notice}
          </div>
        )}

        {loading ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : items.length === 0 ? (
          <Card>
            <EmptyState title="Chưa có yêu cầu bảo trì" description="Các yêu cầu sự cố sẽ hiển thị tại đây." />
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((m) => {
              const st = STATUS_BADGE[m.status] || STATUS_BADGE.OPEN
              return (
                <Card key={m.id}>
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge label={st.label} variant={st.variant} />
                        <span className="text-sm font-bold text-slate-900">
                          {m.houseName} · Phòng {m.roomNumber}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 whitespace-pre-line">{m.description}</p>
                      {m.photos.length > 0 && (
                        <img src={m.photos[0]} alt="Ảnh sự cố" className="h-20 w-28 object-cover rounded-lg border border-slate-200" />
                      )}
                      <p className="text-xs text-slate-500">
                        Gửi lúc {new Date(m.createdAt).toLocaleString('vi-VN')}
                        {m.handledBy ? ` · Người xử lý #${m.handledBy}` : ''}
                      </p>
                      {m.resolutionNote && <p className="text-xs text-emerald-700">Ghi chú: {m.resolutionNote}</p>}
                    </div>
                    {m.isOwner && m.status !== 'RESOLVED' && (
                      <div className="flex flex-wrap gap-2 shrink-0">
                        {m.status === 'OPEN' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setNote('')
                              setUpdating({ item: m, status: 'IN_PROGRESS' })
                            }}
                          >
                            Bắt đầu xử lý
                          </Button>
                        )}
                        <Button
                          size="sm"
                          onClick={() => {
                            setNote('')
                            setUpdating({ item: m, status: 'RESOLVED' })
                          }}
                        >
                          Đánh dấu đã xử lý
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        {formOpen && (
          <ModalDialog isOpen onClose={() => setFormOpen(false)} title="Gửi yêu cầu bảo trì">
            <form onSubmit={(e) => void submitTicket(e)} className="space-y-4">
              <div className="form-group">
                <label htmlFor="mt-contract" className="label">Phòng đang thuê *</label>
                <select id="mt-contract" value={contractId} onChange={(e) => setContractId(e.target.value)} className="input-field" required>
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.room.house.name} · Phòng {c.room.roomNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="mt-desc" className="label">Mô tả sự cố *</label>
                <textarea id="mt-desc" rows={4} required minLength={5} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" />
              </div>
              <div className="form-group">
                <label htmlFor="mt-photo" className="label">Đường dẫn ảnh (tùy chọn)</label>
                <input id="mt-photo" type="text" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="https://... hoặc /images/..." className="input-field" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Hủy</Button>
                <Button type="submit" loading={saving}>Gửi yêu cầu</Button>
              </div>
            </form>
          </ModalDialog>
        )}

        {updating && (
          <ModalDialog isOpen onClose={() => setUpdating(null)} title={updating.status === 'RESOLVED' ? 'Đánh dấu đã xử lý' : 'Bắt đầu xử lý sự cố'}>
            <form onSubmit={(e) => void submitUpdate(e)} className="space-y-4">
              <div className="form-group">
                <label htmlFor="mt-note" className="label">
                  Ghi chú {updating.status === 'RESOLVED' ? '(bắt buộc) *' : '(tùy chọn)'}
                </label>
                <textarea id="mt-note" rows={3} required={updating.status === 'RESOLVED'} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="input-field" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setUpdating(null)}>Hủy</Button>
                <Button type="submit" loading={saving}>Cập nhật</Button>
              </div>
            </form>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
