import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import Button from '../components/Button'
import Card from '../components/Card'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'

interface Rate {
  id: number
  price: string
  effectiveFrom: string
}

interface Rates {
  houseName: string
  rates: Rate[]
}

export default function UtilityRatePage() {
  const { id } = useParams()
  const url = '/api/v1/houses/' + id + '/utility-rates/electric'
  const [data, setData] = useState<Rates | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [price, setPrice] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoadError(false)
    setData(null)
    void axios.get<{ data: Rates }>(url, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setData(data.data) })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true) })
    return () => controller.abort()
  }, [retry, url])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const amount = price.trim()
    setError('')
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setError('Đơn giá phải lớn hơn 0 và có tối đa 2 chữ số thập phân.')
      return
    }
    setSaving(true)
    try {
      const response = await axios.post<{ data: Rate }>(url, { price: amount, effectiveFrom })
      setData((previous) => previous && ({
        ...previous,
        rates: [response.data.data, ...previous.rates]
          .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)),
      }))
      setPrice('')
      setEffectiveFrom('')
    } catch (cause) {
      const status = axios.isAxiosError(cause) ? cause.response?.status : undefined
      setError(status === 409 ? 'Ngày này đã có giá điện. Hãy chọn ngày hiệu lực khác.'
        : status === 400 ? 'Đơn giá hoặc ngày hiệu lực không hợp lệ.'
          : 'Không thể lưu giá điện. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Layout role="landlord">
      <section className="section">
        <div className="page-container max-w-3xl space-y-4">
          <Link to="/houses" className="text-primary-700">← Quản lý khu trọ</Link>
          <h1 className="text-2xl font-bold">Giá điện{data && ' · ' + data.houseName}</h1>
          {loadError ? <ErrorMessage message="Không thể tải giá điện." onRetry={() => setRetry(retry + 1)} />
            : !data ? <p role="status">Đang tải giá điện…</p> : (
              <>
                <Card>
                  <form onSubmit={save} className="space-y-3">
                    <label className="block">
                      Đơn giá (đ/kWh)
                      <input className="mt-1 block w-full rounded border px-3 py-2" required inputMode="decimal"
                        value={price} onChange={(event) => setPrice(event.target.value)} />
                    </label>
                    <label className="block">
                      Ngày hiệu lực
                      <input className="mt-1 block w-full rounded border px-3 py-2" required min="1000-01-01"
                        max="9999-12-31" type="date" value={effectiveFrom}
                        onChange={(event) => setEffectiveFrom(event.target.value)} />
                    </label>
                    {error && <p className="text-danger-700" role="alert">{error}</p>}
                    <Button type="submit" loading={saving}>Lưu giá điện</Button>
                  </form>
                </Card>
                <Card>
                  <h2 className="font-semibold">Lịch sử giá điện</h2>
                  {data.rates.length ? (
                    <table className="mt-2 w-full text-left">
                      <thead><tr><th>Hiệu lực từ</th><th>Đơn giá</th></tr></thead>
                      <tbody>
                        {data.rates.map((rate) => (
                          <tr key={rate.id} className="border-t">
                            <td className="py-2">{rate.effectiveFrom.slice(0, 10)}</td>
                            <td>{Number(rate.price).toLocaleString('vi-VN')} đ/kWh</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : <p>Chưa có giá điện.</p>}
                </Card>
              </>
            )}
        </div>
      </section>
    </Layout>
  )
}
