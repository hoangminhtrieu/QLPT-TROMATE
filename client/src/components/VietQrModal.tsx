import { FormEvent, useEffect, useState } from 'react'
import axios from 'axios'
import QRCode from 'qrcode'
import { Banner as AstryxBanner } from '@astryxdesign/core/Banner'
import Badge from './Badge'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import ModalDialog from './ModalDialog'
import Skeleton from './Skeleton'

interface VietQrData {
  invoiceId: number
  invoiceCode: string
  periodMonth: string
  houseName: string
  roomNumber: string
  bankCode: string
  bankAccountNo: string
  totalAmount: number
  paidAmount: number
  remainingAmount: number
  amount: number
  reference: string
  qrPayload: string
  note: string
}

interface VietQrModalProps {
  invoiceId: number | null
  isTenantView: boolean
  onClose: () => void
  onReported?: () => void
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fallback below
  }
  const host = document.activeElement?.closest('dialog') ?? document.body
  const el = document.createElement('textarea')
  el.value = text
  el.setAttribute('readonly', '')
  el.style.position = 'fixed'
  el.style.opacity = '0'
  host.appendChild(el)
  el.focus()
  el.select()
  const ok = document.execCommand('copy')
  host.removeChild(el)
  return ok
}

export default function VietQrModal({ invoiceId, isTenantView, onClose, onReported }: VietQrModalProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<VietQrData | null>(null)
  const [qrImage, setQrImage] = useState<string | null>(null)
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null)

  // US-073: Tenant transfer report state
  const [reportAmount, setReportAmount] = useState('')
  const [bankRef, setBankRef] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reportSuccess, setReportSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (!invoiceId) return
    setLoading(true)
    setError(null)
    setData(null)
    setQrImage(null)
    setCopiedMsg(null)
    setReportSuccess(null)

    axios
      .get<{ data: VietQrData }>(`/api/v1/payments/invoices/${invoiceId}/vietqr`)
      .then(async (res) => {
        const d = res.data.data
        setData(d)
        setReportAmount(String(d.remainingAmount))
        const url = await QRCode.toDataURL(d.qrPayload, { width: 220, margin: 1 })
        setQrImage(url)
      })
      .catch((err) => {
        setError(err.response?.data?.error?.message || 'Không thể tạo mã VietQR cho hóa đơn này')
      })
      .finally(() => setLoading(false))
  }, [invoiceId])

  if (!invoiceId) return null

  const handleCopy = async (label: string, value: string) => {
    const ok = await copyText(value)
    setCopiedMsg(ok ? `Đã sao chép ${label}: ${value}` : `Không thể tự động sao chép ${label}`)
  }

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!data) return
    setError(null)
    setReportSuccess(null)
    setSubmitting(true)
    try {
      await axios.post(`/api/v1/payments/tenant/invoices/${data.invoiceId}/report`, {
        amount: Number(reportAmount),
        bankReference: bankRef.trim() || undefined,
        note: note.trim() || undefined,
      })
      setReportSuccess('Đã gửi thông báo chuyển khoản (PENDING_VERIFICATION). Chủ trọ sẽ kiểm tra và xác nhận.')
      setBankRef('')
      setNote('')
      onReported?.()
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể gửi thông báo chuyển khoản')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalDialog
      isOpen={Boolean(invoiceId)}
      onClose={onClose}
      title={data ? `Thanh toán VietQR · ${data.invoiceCode}` : 'Thanh toán VietQR'}
      description={data ? `${data.houseName} — Phòng ${data.roomNumber} · Kỳ ${data.periodMonth}` : undefined}
      width={580}
    >
      <div className="space-y-4">
        {error && <ErrorMessage message={error} />}
        {copiedMsg && <AstryxBanner status="success" title={copiedMsg} className="rounded-xl" />}
        {reportSuccess && <AstryxBanner status="success" title={reportSuccess} className="rounded-xl" />}

        {loading ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <Skeleton width={200} height={200} radius={3} />
            <Skeleton width="60%" height={18} />
          </div>
        ) : data && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4">
                {qrImage && <img src={qrImage} alt={`Mã VietQR hóa đơn ${data.invoiceCode}`} className="w-48 h-48 rounded-lg bg-white p-1" />}
                <div className="mt-2">
                  <Badge label="VietQR NAPAS 247" variant="cyan" />
                </div>
              </div>

              <div className="sm:col-span-7 space-y-2.5 text-sm">
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Ngân hàng (BIN)</span>
                  <span className="font-semibold text-slate-900 font-mono">{data.bankCode}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Số tài khoản</span>
                  <span className="font-semibold text-slate-900 font-mono">{data.bankAccountNo}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Số tiền cần chuyển</span>
                  <span className="font-bold text-[#0F2942]">{data.remainingAmount.toLocaleString('vi-VN')} đ</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Nội dung CK</span>
                  <span className="font-semibold text-cyan-800 font-mono">{data.reference}</span>
                </div>

                {/* US-072: Copy amount and transfer reference */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopy('số tiền', String(data.remainingAmount))}
                  >
                    Sao chép số tiền
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopy('nội dung chuyển khoản', data.reference)}
                  >
                    Sao chép nội dung CK
                  </Button>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
              {data.note}
            </p>

            {/* US-073: Tenant reports transfer -> PENDING_VERIFICATION only */}
            {isTenantView && (
              <form onSubmit={handleReportSubmit} className="border-t border-slate-200 pt-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Báo đã chuyển khoản (chờ chủ trọ đối soát)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="form-group">
                    <label htmlFor="report-amount" className="label">Số tiền đã chuyển (đ) *</label>
                    <input
                      id="report-amount"
                      type="number"
                      min={1}
                      max={data.remainingAmount}
                      required
                      value={reportAmount}
                      onChange={(e) => setReportAmount(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="report-ref" className="label">Mã tham chiếu ngân hàng</label>
                    <input
                      id="report-ref"
                      type="text"
                      maxLength={100}
                      value={bankRef}
                      onChange={(e) => setBankRef(e.target.value)}
                      placeholder="VD: FT2634400123"
                      className="input-field"
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="report-note" className="label">Ghi chú</label>
                  <input
                    id="report-note"
                    type="text"
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Đã chuyển khoản qua Vietcombank"
                    className="input-field"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={onClose}>Đóng</Button>
                  <Button type="submit" loading={submitting} disabled={submitting}>
                    Gửi thông báo đã chuyển khoản
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </ModalDialog>
  )
}
