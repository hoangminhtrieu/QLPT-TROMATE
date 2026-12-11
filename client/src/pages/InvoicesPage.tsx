import { FormEvent, useEffect, useState } from 'react'
import axios from 'axios'
import { Banner as AstryxBanner } from '@astryxdesign/core/Banner'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge, { type StatusTone } from '../components/Badge'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import VietQrModal from '../components/VietQrModal'
import { useAuth } from '../services/authContext'

const invoiceBadgeTone: Record<string, StatusTone> = {
  DRAFT: 'warning',
  ISSUED: 'info',
  PARTIALLY_PAID: 'cyan',
  PAID: 'success',
  VOID: 'error',
}

interface InvoiceItemRow {
  id?: number
  itemType: string
  description: string
  quantity: number
  unitPrice: number
  amount: number
}

interface InvoiceRow {
  id: number
  invoiceCode: string
  periodMonth: string
  totalAmount: number
  paidAmount: number
  status: string
  voidReason?: string | null
  replacesInvoice?: { invoiceCode: string } | null
  replacedBy?: { invoiceCode: string }[]
  items: InvoiceItemRow[]
  contract?: {
    room: { roomNumber: string; house: { id?: number; name: string } }
    tenant?: { fullName?: string } | null
  }
}

interface ContractOption {
  id: number
  status: string
  room: { roomNumber: string; house: { name: string } }
  tenantName?: string | null
}

export default function InvoicesPage() {
  const { user } = useAuth()
  const isLandlord = user?.roles?.includes('LANDLORD')

  const [invoices, setInvoices] = useState<InvoiceRow[]>([])
  const [stats, setStats] = useState({ totalBilled: 0, totalPaid: 0, totalUnpaid: 0 })
  const [contracts, setContracts] = useState<ContractOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [selectedContractId, setSelectedContractId] = useState<number | ''>('')
  const [periodMonth, setPeriodMonth] = useState(new Date().toISOString().slice(0, 7))
  const [preview, setPreview] = useState<{ items: InvoiceItemRow[]; totalAmount: number; warnings: string[] } | null>(null)
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPeriod, setFilterPeriod] = useState('')
  const [filterHouse, setFilterHouse] = useState('')
  const [houses, setHouses] = useState<{ id: number; name: string }[]>([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [qrInvoiceId, setQrInvoiceId] = useState<number | null>(null)

  const loadOwnerData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [invRes, wbRes, houseRes] = await Promise.all([
        axios.get('/api/v1/invoices/owner', {
          params: {
            status: filterStatus || undefined,
            periodMonth: filterPeriod || undefined,
            houseId: filterHouse || undefined,
            page,
            limit: 10,
          },
        }),
        axios.get('/api/v1/contracts/owner'),
        axios.get('/api/v1/houses'),
      ])
      setInvoices(invRes.data?.data?.items || [])
      setStats(invRes.data?.data?.stats || { totalBilled: 0, totalPaid: 0, totalUnpaid: 0 })
      setPagination(invRes.data?.data?.pagination || { page: 1, totalPages: 1, total: 0 })
      setHouses(Array.isArray(houseRes.data?.data) ? houseRes.data.data : [])
      const activeContracts = (wbRes.data?.data?.contracts || []).filter((c: ContractOption) => c.status === 'ACTIVE')
      setContracts(activeContracts)
      if (activeContracts.length > 0 && !selectedContractId) {
        setSelectedContractId(activeContracts[0].id)
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải danh sách hóa đơn')
    } finally {
      setLoading(false)
    }
  }

  const loadTenantData = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get('/api/v1/invoices/tenant')
      setInvoices(res.data?.data || [])
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải hóa đơn của bạn')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isLandlord) void loadOwnerData()
    else void loadTenantData()
  }, [isLandlord, filterStatus, filterPeriod, filterHouse, page])

  const handlePreview = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedContractId) return
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post('/api/v1/invoices/owner/preview', {
        contractId: Number(selectedContractId),
        periodMonth,
      })
      setPreview(res.data?.data)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể xem trước hóa đơn')
    }
  }

  const handleCreateDraft = async () => {
    if (!selectedContractId) return
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post('/api/v1/invoices/owner', {
        contractId: Number(selectedContractId),
        periodMonth,
      })
      setPreview(null)
      const warnings: string[] = res.data?.data?.warnings || []
      setNotice(
        warnings.length > 0
          ? `Đã tạo hóa đơn nháp (DRAFT). Lưu ý: ${warnings.join('; ')}`
          : 'Đã tạo hóa đơn nháp (DRAFT) thành công',
      )
      await loadOwnerData()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tạo hóa đơn nháp')
    }
  }

  const handleIssue = async (id: number) => {
    setError(null)
    setNotice(null)
    try {
      await axios.post(`/api/v1/invoices/owner/${id}/issue`)
      setNotice('Đã phát hành hóa đơn và khóa số liệu kỳ thanh toán.')
      await loadOwnerData()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể phát hành hóa đơn')
    }
  }

  const handleVoid = async (id: number) => {
    const reason = window.prompt('Nhập lý do hủy hóa đơn:')
    if (!reason?.trim()) return
    setError(null)
    setNotice(null)
    try {
      await axios.post(`/api/v1/invoices/owner/${id}/void`, { reason: reason.trim() })
      setNotice('Đã hủy hóa đơn (VOID) và lưu lịch sử')
      await loadOwnerData()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể hủy hóa đơn')
    }
  }

  const handleReplace = async (id: number) => {
    const reason = window.prompt('Hóa đơn đã phát hành không được sửa. Nhập lý do hủy và lập hóa đơn thay thế:')
    if (!reason?.trim()) return
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post(`/api/v1/invoices/owner/${id}/replace`, { reason: reason.trim() })
      const next = res.data?.data?.replacement
      setNotice(`Đã hủy hóa đơn cũ và tạo hóa đơn thay thế ${next?.invoiceCode ?? ''} (DRAFT). Hãy kiểm tra rồi phát hành.`)
      await loadOwnerData()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể thay thế hóa đơn')
    }
  }

  const handleShare = async (id: number) => {
    setError(null)
    try {
      const res = await axios.post(`/api/v1/invoices/owner/${id}/share`, { ttlHours: 72 })
      const token = res.data?.data?.token
      if (token) {
        setShareUrl(`${window.location.origin}/invoices/share/${token}`)
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tạo liên kết chia sẻ')
    }
  }

  // US-078: Web Share API when supported, fallback to copying the link, never claiming message was sent.
  const handleDeviceShare = async (inv: InvoiceRow) => {
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post(`/api/v1/invoices/owner/${inv.id}/share`, { ttlHours: 72 })
      const token = res.data?.data?.token
      if (!token) return
      const url = `${window.location.origin}/invoices/share/${token}`
      setShareUrl(url)
      const shareData = {
        title: `Hóa đơn ${inv.invoiceCode} (${inv.periodMonth})`,
        text: `Hóa đơn ${inv.invoiceCode} — Tổng ${inv.totalAmount.toLocaleString('vi-VN')} đ`,
        url,
      }
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share(shareData)
          setNotice('Đã mở hộp thoại chia sẻ của thiết bị (vui lòng xác nhận hoàn tất gửi trên ứng dụng như Zalo).')
          return
        } catch (shareErr: any) {
          if (shareErr?.name === 'AbortError') {
            setNotice('Đã hủy hộp thoại chia sẻ; liên kết hóa đơn vẫn hiển thị bên dưới.')
            return
          }
        }
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        setNotice('Trình duyệt không hỗ trợ Web Share; đã sao chép liên kết hóa đơn để bạn dán gửi thủ công.')
      } else {
        setNotice('Trình duyệt không hỗ trợ Web Share; hãy sao chép liên kết hóa đơn bên dưới để gửi thủ công.')
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể chuẩn bị liên kết chia sẻ')
    }
  }

  const role = isLandlord ? 'landlord' : 'tenant'

  return (
    <Layout
      role={role as any}
      breadcrumbs={[{ label: 'Bảng điều khiển', to: '/dashboard' }, { label: 'Hóa đơn & công nợ' }]}
    >
      <section className="py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Hóa đơn & Công nợ</h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? 'Xem trước, lập nháp, phát hành bất biến, hủy có lý do và chia sẻ hóa đơn cho khách thuê.'
                : 'Theo dõi chi tiết hóa đơn hàng kỳ và trạng thái thanh toán của bạn.'}
            </p>
          </div>

          {error && <ErrorMessage message={error} />}
          {notice && <AstryxBanner status="success" title={notice} className="rounded-xl" />}
          {shareUrl && (
            <AstryxBanner
              status="info"
              title="Liên kết tra cứu hóa đơn (hiệu lực 72 giờ)"
              description={
                <a href={shareUrl} target="_blank" rel="noreferrer" className="underline font-semibold break-all text-cyan-800">
                  {shareUrl}
                </a>
              }
              className="rounded-xl"
            />
          )}

          {isLandlord && (
            <>
              {/* Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tổng phải thu</p>
                  <p className="text-2xl font-bold text-[#0F2942] mt-1">{stats.totalBilled.toLocaleString('vi-VN')} đ</p>
                </Card>
                <Card className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Đã thu</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">{stats.totalPaid.toLocaleString('vi-VN')} đ</p>
                </Card>
                <Card className="!p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Còn nợ</p>
                  <p className="text-2xl font-bold text-amber-700 mt-1">{stats.totalUnpaid.toLocaleString('vi-VN')} đ</p>
                </Card>
              </div>

              {/* Create / Preview */}
              <Card>
                <h2 className="text-base font-bold text-slate-900 mb-3">Lập hóa đơn mới</h2>
                {contracts.length === 0 ? (
                  <p className="text-sm text-slate-500">Chưa có hợp đồng ACTIVE nào để lập hóa đơn.</p>
                ) : (
                  <form onSubmit={handlePreview} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">Hợp đồng ACTIVE</label>
                      <select value={selectedContractId} onChange={(e) => setSelectedContractId(Number(e.target.value))} className="w-full px-3 py-2 border rounded-lg text-sm">
                        {contracts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.room.house.name} — Phòng {c.room.roomNumber} ({c.tenantName || 'Khách thuê'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Kỳ (YYYY-MM)</label>
                      <input type="month" aria-label="Kỳ hóa đơn (YYYY-MM)" value={periodMonth} onChange={(e) => setPeriodMonth(e.target.value)} required className="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <Button type="submit">Xem trước (Preview)</Button>
                  </form>
                )}

                {preview && (
                  <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
                    {preview.warnings.length > 0 && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                        {preview.warnings.map((w) => <p key={w}>• {w}</p>)}
                      </div>
                    )}
                    <div className="tm-table-wrap">
                      <table className="tm-table">
                        <thead>
                          <tr><th>Khoản mục</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr>
                        </thead>
                        <tbody>
                          {preview.items.map((it, idx) => (
                            <tr key={idx}>
                              <td>{it.description}</td>
                              <td>{it.quantity}</td>
                              <td>{it.unitPrice.toLocaleString('vi-VN')}</td>
                              <td className="font-semibold text-slate-900">{it.amount.toLocaleString('vi-VN')} đ</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-lg">Tổng cộng: {preview.totalAmount.toLocaleString('vi-VN')} đ</p>
                      <Button onClick={handleCreateDraft}>Tạo hóa đơn nháp (DRAFT)</Button>
                    </div>
                  </div>
                )}
              </Card>

              {/* Filter */}
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Kỳ</label>
                  <input type="month" aria-label="Lọc theo kỳ hóa đơn" value={filterPeriod} onChange={(e) => { setPage(1); setFilterPeriod(e.target.value) }} className="px-3 py-1.5 border rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Khu trọ</label>
                  <select value={filterHouse} onChange={(e) => { setPage(1); setFilterHouse(e.target.value) }} className="px-3 py-1.5 border rounded-lg text-sm">
                    <option value="">Tất cả khu trọ</option>
                    {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Trạng thái</label>
                  <select value={filterStatus} onChange={(e) => { setPage(1); setFilterStatus(e.target.value) }} className="px-3 py-1.5 border rounded-lg text-sm">
                    <option value="">Tất cả</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="ISSUED">ISSUED</option>
                    <option value="PARTIALLY_PAID">PARTIALLY_PAID</option>
                    <option value="PAID">PAID</option>
                    <option value="VOID">VOID</option>
                  </select>
                </div>
                {(filterPeriod || filterHouse || filterStatus) && (
                  <Button variant="secondary" onClick={() => { setPage(1); setFilterPeriod(''); setFilterHouse(''); setFilterStatus('') }}>
                    Xóa lọc
                  </Button>
                )}
              </div>
            </>
          )}

          {loading ? (
            <div className="space-y-4" role="status" aria-label="Đang tải hóa đơn">
              {[1, 2].map((i) => (
                <Card key={i} className="space-y-3">
                  <Skeleton height={20} width="45%" />
                  <Skeleton height={16} width="70%" />
                </Card>
              ))}
            </div>
          ) : invoices.length === 0 ? (
            <EmptyState title="Chưa có hóa đơn nào" description="Hóa đơn sẽ hiển thị tại đây sau khi được tạo." />
          ) : (
            <div className="space-y-4">
              {invoices.map((inv) => (
                <Card key={inv.id}>
                  <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
                    <div>
                      <p className="font-bold text-slate-900">{inv.invoiceCode} · Kỳ {inv.periodMonth}</p>
                      <p className="text-xs text-slate-600">
                        {inv.contract?.room?.house?.name} — Phòng {inv.contract?.room?.roomNumber}
                      </p>
                      {inv.voidReason && <p className="text-xs text-red-600 mt-1">Lý do hủy: {inv.voidReason}</p>}
                      {inv.replacesInvoice && <p className="text-xs text-slate-600 mt-1">Thay thế cho hóa đơn {inv.replacesInvoice.invoiceCode}</p>}
                      {inv.replacedBy && inv.replacedBy.length > 0 && (
                        <p className="text-xs text-slate-600 mt-1">Đã được thay thế bởi {inv.replacedBy.map((r) => r.invoiceCode).join(', ')}</p>
                      )}
                    </div>
                    <div className="text-right space-y-1">
                      <Badge label={inv.status} variant={invoiceBadgeTone[inv.status] ?? 'neutral'} />
                      <p className="text-xl font-bold text-[#0F2942]">{inv.totalAmount.toLocaleString('vi-VN')} đ</p>
                      <p className="text-xs text-slate-500">Đã trả: {inv.paidAmount.toLocaleString('vi-VN')} đ</p>
                    </div>
                  </div>

                  {inv.items?.length > 0 && (
                    <details className="mb-3">
                      <summary className="cursor-pointer text-xs font-semibold text-teal-700">Xem chi tiết {inv.items.length} khoản</summary>
                      <ul className="mt-2 space-y-1 text-sm">
                        {inv.items.map((it, idx) => (
                          <li key={it.id ?? idx} className="flex justify-between gap-3 border-b border-slate-50 py-1">
                            <span>{it.description}</span>
                            <span className="font-medium whitespace-nowrap">{it.amount.toLocaleString('vi-VN')} đ</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  {isLandlord ? (
                    <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                      {inv.status === 'DRAFT' && (
                        <Button onClick={() => handleIssue(inv.id)}>Phát hành (ISSUED)</Button>
                      )}
                      {['ISSUED', 'PARTIALLY_PAID'].includes(inv.status) && (
                        <Button variant="secondary" onClick={() => setQrInvoiceId(inv.id)}>Xem VietQR</Button>
                      )}
                      {inv.status !== 'DRAFT' && inv.status !== 'VOID' && (
                        <>
                          <Button variant="secondary" onClick={() => handleShare(inv.id)}>Tạo link chia sẻ</Button>
                          <Button variant="secondary" onClick={() => void handleDeviceShare(inv)}>Chia sẻ qua thiết bị</Button>
                        </>
                      )}
                      {inv.status === 'ISSUED' && inv.paidAmount === 0 && (
                        <Button variant="secondary" onClick={() => handleReplace(inv.id)}>Thay thế (hủy + lập lại)</Button>
                      )}
                      {inv.status !== 'VOID' && inv.paidAmount === 0 && (
                        <Button variant="secondary" onClick={() => handleVoid(inv.id)}>Hủy (VOID)</Button>
                      )}
                    </div>
                  ) : (
                    ['ISSUED', 'PARTIALLY_PAID'].includes(inv.status) && (
                      <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                        <Button onClick={() => setQrInvoiceId(inv.id)}>Thanh toán VietQR & Báo chuyển khoản</Button>
                      </div>
                    )
                  )}
                </Card>
              ))}
            </div>
          )}

          {isLandlord && pagination.totalPages > 1 && (
            <nav aria-label="Phân trang hóa đơn" className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-600">Trang {pagination.page} / {pagination.totalPages} · {pagination.total} hóa đơn</span>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Trang trước</Button>
                <Button variant="secondary" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Trang sau</Button>
              </div>
            </nav>
          )}
        </div>
      </section>

      {qrInvoiceId !== null && (
        <VietQrModal
          invoiceId={qrInvoiceId}
          isTenantView={!isLandlord}
          onClose={() => setQrInvoiceId(null)}
          onReported={() => {
            if (!isLandlord) void loadTenantData()
          }}
        />
      )}
    </Layout>
  )
}
