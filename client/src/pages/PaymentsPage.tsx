import { FormEvent, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { Banner as AstryxBanner } from '@astryxdesign/core/Banner'
import Badge, { type StatusTone } from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'
import Skeleton from '../components/Skeleton'
import { useAuth } from '../services/authContext'

interface PaymentRow {
  id: number
  invoiceId: number
  amount: number
  paymentMethod: string
  paymentDate?: string | null
  bankReference?: string | null
  note?: string | null
  status: string
  confirmedAt?: string | null
  reversedAt?: string | null
  reversalReason?: string | null
  createdAt: string
  invoice?: {
    invoiceCode: string
    periodMonth: string
    totalAmount: number
    paidAmount: number
    status: string
    contract?: { room: { roomNumber: string; house: { id: number; name: string } } }
  }
}

interface PayableInvoice {
  id: number
  invoiceCode: string
  periodMonth: string
  totalAmount: number
  paidAmount: number
  status: string
  contract?: { room: { roomNumber: string; house: { name: string } } }
}

interface ReportData {
  totalCollected: number
  totalBilled: number
  totalPaid: number
  totalUnpaid: number
  confirmedPaymentCount: number
  invoiceCount: number
  byHouse: {
    houseId: number
    houseName: string
    collected: number
    billed: number
    paid: number
    unpaid: number
    confirmedPaymentCount: number
    invoiceCount: number
  }[]
}

const paymentTone: Record<string, StatusTone> = {
  PENDING_VERIFICATION: 'warning',
  CONFIRMED: 'success',
  REJECTED: 'error',
  REVERSED: 'neutral',
}

export default function PaymentsPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const isLandlord = Boolean(user?.roles?.includes('LANDLORD'))
  const activeTab = (searchParams.get('tab') as 'reconcile' | 'report' | 'reminders') || 'reconcile'

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Reconciliation state
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [filterStatus, setFilterStatus] = useState('')
  const [onlyUnreconciled, setOnlyUnreconciled] = useState(false)
  const [filterHouseId, setFilterHouseId] = useState('')
  const [houses, setHouses] = useState<{ id: number; name: string }[]>([])

  // Direct record form (US-074 / US-075)
  const [payableInvoices, setPayableInvoices] = useState<PayableInvoice[]>([])
  const [recordInvoiceId, setRecordInvoiceId] = useState<number | ''>('')
  const [recordAmount, setRecordAmount] = useState('')
  const [recordMethod, setRecordMethod] = useState<'BANK_TRANSFER' | 'VIETQR' | 'CASH'>('BANK_TRANSFER')
  const [recordRef, setRecordRef] = useState('')
  const [recordNote, setRecordNote] = useState('')

  // Report state (US-080)
  const [reportHouseId, setReportHouseId] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [report, setReport] = useState<ReportData | null>(null)

  // Reminder settings (US-079)
  const [remEnabled, setRemEnabled] = useState(false)
  const [remDays, setRemDays] = useState(3)
  const [remMinAmount, setRemMinAmount] = useState(0)
  const [remPeriod, setRemPeriod] = useState(new Date().toISOString().slice(0, 7))

  const loadLandlordData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [payRes, houseRes, invRes, remRes] = await Promise.all([
        axios.get('/api/v1/payments/owner', {
          params: {
            status: onlyUnreconciled ? undefined : filterStatus || undefined,
            unreconciled: onlyUnreconciled ? 'true' : undefined,
            houseId: filterHouseId || undefined,
            limit: 50,
          },
        }),
        axios.get('/api/v1/houses'),
        axios.get('/api/v1/invoices/owner', { params: { limit: 50 } }),
        axios.get('/api/v1/payments/owner/reminders/settings'),
      ])
      setPayments(payRes.data?.data?.items || [])
      setPendingCount(payRes.data?.data?.pendingCount || 0)
      setHouses(Array.isArray(houseRes.data?.data) ? houseRes.data.data : [])
      const openInvs: PayableInvoice[] = (invRes.data?.data?.items || []).filter((i: PayableInvoice) =>
        ['ISSUED', 'PARTIALLY_PAID'].includes(i.status),
      )
      setPayableInvoices(openInvs)
      if (openInvs.length > 0 && !recordInvoiceId) {
        setRecordInvoiceId(openInvs[0].id)
      }
      const rs = remRes.data?.data
      if (rs) {
        setRemEnabled(Boolean(rs.enabled))
        setRemDays(Number(rs.daysBeforeDue ?? 3))
        setRemMinAmount(Number(rs.minAmount ?? 0))
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải dữ liệu thanh toán')
    } finally {
      setLoading(false)
    }
  }

  const loadReport = async () => {
    setError(null)
    try {
      const res = await axios.get<{ data: ReportData }>('/api/v1/payments/owner/report', {
        params: {
          houseId: reportHouseId || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        },
      })
      setReport(res.data.data)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải báo cáo thu và công nợ')
    }
  }

  const loadTenantData = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get('/api/v1/payments/tenant')
      setPayments(res.data?.data || [])
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải lịch sử thanh toán')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isLandlord) {
      void loadLandlordData()
      void loadReport()
    } else {
      void loadTenantData()
    }
  }, [isLandlord, filterStatus, onlyUnreconciled, filterHouseId])

  useEffect(() => {
    if (isLandlord && activeTab === 'report') {
      void loadReport()
    }
  }, [isLandlord, activeTab, reportHouseId, fromDate, toDate])

  const handleConfirm = async (paymentId: number) => {
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post(`/api/v1/payments/owner/${paymentId}/confirm`, {})
      const inv = res.data?.data?.invoice
      setNotice(`Đã xác nhận giao dịch #${paymentId}. Trạng thái hóa đơn ${inv?.invoiceCode}: ${inv?.status} (còn nợ ${(inv?.remainingAmount ?? 0).toLocaleString('vi-VN')} đ).`)
      await loadLandlordData()
      await loadReport()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể xác nhận giao dịch')
    }
  }

  const handleReject = async (paymentId: number) => {
    const reason = window.prompt('Nhập lý do từ chối giao dịch:')
    if (!reason || !reason.trim()) return
    setError(null)
    setNotice(null)
    try {
      await axios.post(`/api/v1/payments/owner/${paymentId}/reject`, { reason: reason.trim() })
      setNotice(`Đã từ chối giao dịch #${paymentId}.`)
      await loadLandlordData()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể từ chối giao dịch')
    }
  }

  const handleReverse = async (paymentId: number) => {
    const reason = window.prompt('Nhập lý do hủy/đảo giao dịch đã xác nhận (bắt buộc):')
    if (!reason || !reason.trim()) return
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post(`/api/v1/payments/owner/${paymentId}/reverse`, { reason: reason.trim() })
      const inv = res.data?.data?.invoice
      setNotice(`Đã đảo giao dịch #${paymentId} và cập nhật lại hóa đơn ${inv?.invoiceCode} (${inv?.status}, còn nợ ${(inv?.remainingAmount ?? 0).toLocaleString('vi-VN')} đ).`)
      await loadLandlordData()
      await loadReport()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể đảo giao dịch')
    }
  }

  const handleDirectRecord = async (e: FormEvent) => {
    e.preventDefault()
    if (!recordInvoiceId) return
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post(`/api/v1/payments/owner/invoices/${recordInvoiceId}/record`, {
        amount: Number(recordAmount),
        paymentMethod: recordMethod,
        bankReference: recordRef.trim() || undefined,
        note: recordNote.trim() || undefined,
      })
      const inv = res.data?.data?.invoice
      setRecordAmount('')
      setRecordRef('')
      setRecordNote('')
      setNotice(`Đã ghi nhận thanh toán cho ${inv?.invoiceCode} -> ${inv?.status} (còn nợ ${(inv?.remainingAmount ?? 0).toLocaleString('vi-VN')} đ).`)
      await loadLandlordData()
      await loadReport()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể ghi nhận thanh toán')
    }
  }

  const handleSaveReminders = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    try {
      await axios.put('/api/v1/payments/owner/reminders/settings', {
        enabled: remEnabled,
        daysBeforeDue: Number(remDays),
        minAmount: Number(remMinAmount),
      })
      setNotice('Đã lưu cấu hình nhắc hóa đơn chưa thanh toán.')
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể lưu cấu hình nhắc nợ')
    }
  }

  const handleRunReminders = async () => {
    setError(null)
    setNotice(null)
    try {
      const res = await axios.post('/api/v1/payments/owner/reminders/run', { periodMonth: remPeriod || undefined })
      const d = res.data?.data
      setNotice(`Đã ghi nhận gửi nhắc ${d?.sent ?? 0} hóa đơn (bỏ qua ${d?.skippedDuplicates ?? 0} hóa đơn đã nhắc trong kỳ).`)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể chạy nhắc nợ')
    }
  }

  return (
    <Layout
      role={isLandlord ? 'landlord' : 'tenant'}
      breadcrumbs={[{ label: 'Bảng điều khiển', to: '/dashboard' }, { label: 'Thanh toán & Đối soát' }]}
    >
      <section className="py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Thanh toán, Đối soát & Báo cáo thu</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                {isLandlord
                  ? 'Xác nhận giao dịch thực nhận, ghi nhận thanh toán từng phần, đảo giao dịch sai, nhắc nợ và báo cáo dòng tiền.'
                  : 'Theo dõi lịch sử báo chuyển khoản và trạng thái đối soát từ chủ trọ.'}
              </p>
            </div>
            {isLandlord && pendingCount > 0 && (
              <Badge label={`${pendingCount} giao dịch chờ đối soát`} variant="warning" />
            )}
          </div>

          {error && <ErrorMessage message={error} />}
          {notice && <AstryxBanner status="success" title={notice} className="rounded-xl" />}

          {isLandlord && (
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3" role="tablist">
              {[
                { key: 'reconcile', label: `Đối soát & Ghi thu (${pendingCount} chờ)` },
                { key: 'report', label: 'Báo cáo thu & công nợ' },
                { key: 'reminders', label: 'Cấu hình nhắc nợ' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.key}
                  onClick={() => setSearchParams({ tab: t.key })}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    activeTab === t.key
                      ? 'bg-[#0F2942] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {isLandlord && activeTab === 'reconcile' && (
            <>
              {/* Direct Record Form (US-074 / US-075) */}
              <Card>
                <h2 className="text-base font-bold text-slate-900 mb-3">Ghi nhận thanh toán trực tiếp (toàn phần hoặc từng phần)</h2>
                {payableInvoices.length === 0 ? (
                  <p className="text-sm text-slate-500">Hiện không có hóa đơn ISSUED hoặc PARTIALLY_PAID nào cần thu.</p>
                ) : (
                  <form onSubmit={handleDirectRecord} className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                    <div className="sm:col-span-2">
                      <label className="label" htmlFor="rec-inv">Hóa đơn</label>
                      <select
                        id="rec-inv"
                        value={recordInvoiceId}
                        onChange={(e) => setRecordInvoiceId(Number(e.target.value))}
                        className="input-field"
                      >
                        {payableInvoices.map((inv) => {
                          const rem = inv.totalAmount - inv.paidAmount
                          return (
                            <option key={inv.id} value={inv.id}>
                              {inv.invoiceCode} — Phòng {inv.contract?.room?.roomNumber} (còn {rem.toLocaleString('vi-VN')} đ)
                            </option>
                          )
                        })}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="rec-amt">Số tiền (đ) *</label>
                      <input
                        id="rec-amt"
                        type="number"
                        min={1}
                        required
                        value={recordAmount}
                        onChange={(e) => setRecordAmount(e.target.value)}
                        placeholder="VD: 1500000"
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="rec-method">Phương thức</label>
                      <select
                        id="rec-method"
                        value={recordMethod}
                        onChange={(e) => setRecordMethod(e.target.value as 'BANK_TRANSFER' | 'VIETQR' | 'CASH')}
                        className="input-field"
                      >
                        <option value="BANK_TRANSFER">Chuyển khoản</option>
                        <option value="VIETQR">VietQR</option>
                        <option value="CASH">Tiền mặt</option>
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="rec-ref">Mã tham chiếu</label>
                      <input
                        id="rec-ref"
                        type="text"
                        value={recordRef}
                        onChange={(e) => setRecordRef(e.target.value)}
                        placeholder="FT..."
                        className="input-field"
                      />
                    </div>
                    <Button type="submit">Xác nhận thu</Button>
                  </form>
                )}
              </Card>

              {/* Filters (US-077) */}
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Lọc theo khu trọ"
                  value={filterHouseId}
                  onChange={(e) => setFilterHouseId(e.target.value)}
                  className="input-field !w-auto"
                >
                  <option value="">Tất cả khu trọ</option>
                  {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
                <select
                  aria-label="Lọc theo trạng thái giao dịch"
                  value={filterStatus}
                  disabled={onlyUnreconciled}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="input-field !w-auto"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="REVERSED">REVERSED</option>
                </select>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={onlyUnreconciled}
                    onChange={(e) => setOnlyUnreconciled(e.target.checked)}
                  />
                  <span>Chỉ giao dịch chưa đối soát</span>
                </label>
              </div>
            </>
          )}

          {/* Transactions Table (Owner & Tenant) */}
          {(!isLandlord || activeTab === 'reconcile') && (
            loading ? (
              <Card className="space-y-3">
                <Skeleton height={24} width="40%" />
                <Skeleton height={44} width="100%" />
              </Card>
            ) : payments.length === 0 ? (
              <EmptyState title="Chưa có giao dịch thanh toán nào" description="Các giao dịch chuyển khoản hoặc ghi thu sẽ hiển thị tại đây." />
            ) : (
              <div className="tm-table-wrap">
                <table className="tm-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Hóa đơn</th>
                      <th>Số tiền</th>
                      <th>Mã tham chiếu</th>
                      <th>Trạng thái</th>
                      <th>Ngày ghi nhận</th>
                      {isLandlord && <th className="text-right">Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="font-mono text-xs">#{p.id}</td>
                        <td>
                          <p className="font-semibold text-slate-900">{p.invoice?.invoiceCode || `#${p.invoiceId}`}</p>
                          <p className="text-xs text-slate-500">
                            {p.invoice?.periodMonth}
                            {p.invoice?.contract?.room ? ` · Phòng ${p.invoice.contract.room.roomNumber}` : ''}
                          </p>
                        </td>
                        <td className="font-bold text-[#0F2942]">{p.amount.toLocaleString('vi-VN')} đ</td>
                        <td className="font-mono text-xs">{p.bankReference || '—'}</td>
                        <td>
                          <Badge label={p.status} variant={paymentTone[p.status] ?? 'neutral'} />
                          {p.reversalReason && <p className="text-[11px] text-red-600 mt-1">{p.reversalReason}</p>}
                        </td>
                        <td className="text-xs text-slate-500">{new Date(p.createdAt).toLocaleString('vi-VN')}</td>
                        {isLandlord && (
                          <td className="text-right space-x-2 whitespace-nowrap">
                            {p.status === 'PENDING_VERIFICATION' && (
                              <>
                                <Button size="sm" onClick={() => void handleConfirm(p.id)}>Xác nhận</Button>
                                <Button size="sm" variant="secondary" onClick={() => void handleReject(p.id)}>Từ chối</Button>
                              </>
                            )}
                            {p.status === 'CONFIRMED' && (
                              <Button size="sm" variant="secondary" onClick={() => void handleReverse(p.id)}>Hủy / Đảo GD</Button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* Tab 2: Revenue & Debt Report (US-080) */}
          {isLandlord && activeTab === 'report' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="label" htmlFor="rep-house">Khu trọ</label>
                  <select id="rep-house" value={reportHouseId} onChange={(e) => setReportHouseId(e.target.value)} className="input-field">
                    <option value="">Tất cả khu trọ</option>
                    {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="rep-from">Từ ngày</label>
                  <input id="rep-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label" htmlFor="rep-to">Đến ngày</label>
                  <input id="rep-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="input-field" />
                </div>
                <Button variant="secondary" onClick={() => { setReportHouseId(''); setFromDate(''); setToDate('') }}>Xóa lọc</Button>
              </div>

              {report && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card className="!p-5">
                      <p className="text-xs font-semibold uppercase text-slate-500">Tổng thực thu (CONFIRMED)</p>
                      <p className="text-2xl font-bold text-emerald-700 mt-1">{report.totalCollected.toLocaleString('vi-VN')} đ</p>
                      <p className="text-xs text-slate-500 mt-1">{report.confirmedPaymentCount} giao dịch hợp lệ</p>
                    </Card>
                    <Card className="!p-5">
                      <p className="text-xs font-semibold uppercase text-slate-500">Tổng phải thu</p>
                      <p className="text-2xl font-bold text-[#0F2942] mt-1">{report.totalBilled.toLocaleString('vi-VN')} đ</p>
                      <p className="text-xs text-slate-500 mt-1">{report.invoiceCount} hóa đơn hiệu lực</p>
                    </Card>
                    <Card className="!p-5">
                      <p className="text-xs font-semibold uppercase text-slate-500">Còn nợ chưa thu</p>
                      <p className="text-2xl font-bold text-amber-700 mt-1">{report.totalUnpaid.toLocaleString('vi-VN')} đ</p>
                    </Card>
                  </div>

                  <div className="tm-table-wrap">
                    <table className="tm-table">
                      <thead>
                        <tr>
                          <th>Khu trọ</th>
                          <th>Số hóa đơn</th>
                          <th>Phải thu</th>
                          <th>Thực thu (CONFIRMED)</th>
                          <th>Còn nợ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.byHouse.map((h) => (
                          <tr key={h.houseId}>
                            <td className="font-semibold text-slate-900">{h.houseName}</td>
                            <td>{h.invoiceCount}</td>
                            <td>{h.billed.toLocaleString('vi-VN')} đ</td>
                            <td className="font-semibold text-emerald-700">{h.collected.toLocaleString('vi-VN')} đ</td>
                            <td className="font-semibold text-amber-700">{h.unpaid.toLocaleString('vi-VN')} đ</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 3: Unpaid Invoice Reminder Settings (US-079) */}
          {isLandlord && activeTab === 'reminders' && (
            <Card className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">Cấu hình nhắc hóa đơn chưa thanh toán</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hệ thống tự động chống gửi trùng theo từng cặp hóa đơn + kỳ.
                </p>
              </div>
              <form onSubmit={handleSaveReminders} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 py-2">
                  <input type="checkbox" checked={remEnabled} onChange={(e) => setRemEnabled(e.target.checked)} />
                  <span>Bật nhắc thanh toán</span>
                </label>
                <div>
                  <label className="label" htmlFor="rem-days">Nhắc trước hạn (ngày)</label>
                  <input id="rem-days" type="number" min={0} max={30} value={remDays} onChange={(e) => setRemDays(Number(e.target.value))} className="input-field" />
                </div>
                <div>
                  <label className="label" htmlFor="rem-min">Số dư tối thiểu (đ)</label>
                  <input id="rem-min" type="number" min={0} step={50000} value={remMinAmount} onChange={(e) => setRemMinAmount(Number(e.target.value))} className="input-field" />
                </div>
                <Button type="submit">Lưu cấu hình</Button>
              </form>

              <div className="border-t border-slate-100 pt-4 flex flex-wrap items-end gap-3">
                <div>
                  <label className="label" htmlFor="rem-period">Kỳ kiểm tra nhắc nợ</label>
                  <input id="rem-period" type="month" value={remPeriod} onChange={(e) => setRemPeriod(e.target.value)} className="input-field" />
                </div>
                <Button variant="secondary" onClick={() => void handleRunReminders()}>Chạy nhắc nợ kỳ này</Button>
              </div>
            </Card>
          )}
        </div>
      </section>
    </Layout>
  )
}
