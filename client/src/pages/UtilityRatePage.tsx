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
  billingMode?: 'METERED' | 'PER_PERSON' | null
}

interface Rates {
  houseName: string
  rates: Rate[]
}

const modes = {
  METERED: { label: 'Theo đồng hồ', unit: 'đ/m³' },
  PER_PERSON: { label: 'Theo người', unit: 'đ/người' },
}

export default function UtilityRatePage({ kind = 'electric' }: { kind?: 'electric' | 'water' }) {
  const { id } = useParams()
  const isWater = kind === 'water'
  const title = isWater ? 'Giá nước' : 'Giá điện'
  const rateName = title.toLowerCase()
  const url = '/api/v1/houses/' + id + '/utility-rates/' + kind
  const [data, setData] = useState<Rates | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [price, setPrice] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [billingMode, setBillingMode] = useState<keyof typeof modes>('METERED')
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
      const response = await axios.post<{ data: Rate }>(url, {
        price: amount, effectiveFrom, billingMode: isWater ? billingMode : undefined,
      })
      setData((previous) => previous && ({
        ...previous,
        rates: [response.data.data, ...previous.rates]
          .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)),
      }))
      setPrice('')
      setEffectiveFrom('')
    } catch (cause) {
      const status = axios.isAxiosError(cause) ? cause.response?.status : undefined
      setError(status === 409 ? 'Ngày này đã có ' + rateName + '. Hãy chọn ngày hiệu lực khác.'
        : status === 400 ? 'Đơn giá hoặc ngày hiệu lực không hợp lệ.'
          : 'Không thể lưu ' + rateName + '. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Layout role="landlord">
      <section className="section">
        <div className="page-container max-w-3xl space-y-4">
          <Link to="/houses" className="text-primary-700">← Quản lý khu trọ</Link>
          <h1 className="text-2xl font-bold">{title}{data && ' · ' + data.houseName}</h1>
          {loadError ? <ErrorMessage message={'Không thể tải ' + rateName + '.'} onRetry={() => setRetry(retry + 1)} />
            : !data ? <p role="status">Đang tải {rateName}…</p> : (
              <>
                <Card>
                  <form onSubmit={save} className="space-y-3">
                    {isWater && (
                      <label className="block">
                        Cách tính giá nước
                        <select className="mt-1 block w-full rounded border px-3 py-2" value={billingMode}
                          onChange={(event) => setBillingMode(event.target.value as keyof typeof modes)}>
                          <option value="METERED">Theo đồng hồ</option>
                          <option value="PER_PERSON">Theo người</option>
                        </select>
                      </label>
                    )}
                    <label className="block">
                      Đơn giá ({isWater ? modes[billingMode].unit : 'đ/kWh'})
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
                    <Button type="submit" loading={saving}>Lưu {rateName}</Button>
                  </form>
                </Card>
                <Card>
                  <h2 className="font-semibold">Lịch sử {rateName}</h2>
                  {data.rates.length ? (
                    <table className="mt-2 w-full text-left">
                      <thead><tr><th>Hiệu lực từ</th>{isWater && <th>Cách tính</th>}<th>Đơn giá</th></tr></thead>
                      <tbody>
                        {data.rates.map((rate) => (
                          <tr key={rate.id} className="border-t">
                            <td className="py-2">{rate.effectiveFrom.slice(0, 10)}</td>
                            {isWater && <td>{rate.billingMode ? modes[rate.billingMode].label : '—'}</td>}
                            <td>{Number(rate.price).toLocaleString('vi-VN')} {rate.billingMode ? modes[rate.billingMode].unit : 'đ/kWh'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : <p>Chưa có {rateName}.</p>}
                </Card>
              </>
            )}
        </div>
      </section>
    </Layout>
  )
}
