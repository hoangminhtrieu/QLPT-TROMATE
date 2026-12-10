import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import axios from 'axios'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Spinner from '../components/Spinner'
import ErrorMessage from '../components/ErrorMessage'

export default function PublicInvoicePage() {
  const { token } = useParams()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    axios
      .get(`/api/v1/invoices/public/${token}`)
      .then((res) => setData(res.data?.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Liên kết không hợp lệ hoặc đã hết hạn'))
      .finally(() => setLoading(false))
  }, [token])

  return (
    <Layout role="guest" showSidebar={false}>
      <section className="py-12 px-4">
        <div className="max-w-2xl mx-auto">
          {loading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : error ? (
            <ErrorMessage message={error} />
          ) : data ? (
            <Card>
              <div className="flex items-start justify-between border-b border-slate-100 pb-4 mb-4">
                <div>
                  <p className="text-xs text-slate-500">Phiếu báo tiền phòng (Tra cứu nhanh)</p>
                  <h1 className="text-xl font-bold text-slate-900">{data.invoiceCode}</h1>
                  <p className="text-sm text-slate-600">{data.houseName} — Phòng {data.roomNumber} · Kỳ {data.periodMonth}</p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">
                  {data.status}
                </span>
              </div>

              <div className="space-y-2 text-sm mb-4">
                {(data.items || []).map((it: any, idx: number) => (
                  <div key={idx} className="flex justify-between py-1 border-b border-slate-50">
                    <span>{it.description}</span>
                    <span className="font-medium">{Number(it.amount).toLocaleString('vi-VN')} đ</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-1 text-sm">
                <div className="flex justify-between font-bold text-base">
                  <span>Tổng cộng</span>
                  <span>{Number(data.totalAmount).toLocaleString('vi-VN')} đ</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Còn phải thanh toán</span>
                  <span className="font-semibold text-teal-700">{Number(data.remainingAmount).toLocaleString('vi-VN')} đ</span>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </section>
    </Layout>
  )
}
