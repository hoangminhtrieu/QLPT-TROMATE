import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import Button from '../components/Button'
import Card from '../components/Card'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'

const units = { HOUSE: 'Khu trọ', ROOM: 'Phòng', PERSON: 'Người' }
type Unit = keyof typeof units
type Fee = { id: number; name: string; unit: Unit; price: string; effectiveFrom: string; effectiveTo: string }
type FeeList = { houseName: string; fees: Fee[] }
type Preview = { total: string; fees: (Fee & { quantity: number; subtotal: string })[] }
const emptyFee = { name: '', unit: 'HOUSE' as Unit, price: '', effectiveFrom: '', effectiveTo: '' }
const inputStyle = 'mt-1 block w-full rounded border px-3 py-2'

function money(value: string) {
  const [integer, decimals] = value.split('.')
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (decimals && decimals !== '00' ? ',' + decimals : '') + ' đ'
}

export default function HouseFeesPage() {
  const { id } = useParams()
  const url = '/api/v1/houses/' + id + '/service-fees'
  const [list, setList] = useState<FeeList | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [draft, setDraft] = useState(emptyFee)
  const [sample, setSample] = useState({ date: '', rooms: '1', people: '1' })
  const [preview, setPreview] = useState<Preview | null>(null)
  const [saving, setSaving] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [previewError, setPreviewError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setList(null)
    setLoadError(false)
    void axios.get<{ data: FeeList }>(url, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setList(data.data) })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true) })
    return () => controller.abort()
  }, [retry, url])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaveError('')
    setSaving(true)
    try {
      const { data } = await axios.post<{ data: Fee }>(url, draft)
      setList((previous) => previous && ({
        ...previous,
        fees: [data.data, ...previous.fees].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)),
      }))
      setDraft(emptyFee)
      setPreview(null)
    } catch (error) {
      const response = axios.isAxiosError<{ error?: { code?: string } }>(error) ? error.response : undefined
      setSaveError(response?.data.error?.code === 'FEE_PERIOD_OVERLAP' ? 'Phí cùng tên đã có trong kỳ hiệu lực này.'
        : response?.status === 400 ? 'Kiểm tra tên, đơn giá và kỳ hiệu lực.'
          : 'Không thể lưu phí dịch vụ. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  const calculate = async (event: FormEvent) => {
    event.preventDefault()
    setPreview(null)
    setPreviewError('')
    setPreviewing(true)
    try {
      const { data } = await axios.get<{ data: Preview }>(url + '/preview', { params: sample })
      setPreview(data.data)
    } catch {
      setPreviewError('Không thể xem trước tổng phí. Kiểm tra ngày và số lượng rồi thử lại.')
    } finally {
      setPreviewing(false)
    }
  }

  return (
    <Layout role="landlord">
      <section className="section">
        <div className="page-container max-w-4xl space-y-4">
          <Link to="/houses" className="text-primary-700">← Quản lý khu trọ</Link>
          <h1 className="text-2xl font-bold">Phí dịch vụ{list && ' · ' + list.houseName}</h1>
          {loadError ? <ErrorMessage message="Không thể tải phí dịch vụ." onRetry={() => setRetry(retry + 1)} />
            : !list ? <p role="status">Đang tải phí dịch vụ…</p> : (
              <>
                <Card>
                  <form onSubmit={save}>
                    <fieldset disabled={saving || previewing} className="grid gap-3 sm:grid-cols-2">
                      <label>Tên phí<input className={inputStyle} required maxLength={100}
                        value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
                      <label>Đơn vị<select className={inputStyle} value={draft.unit}
                        onChange={(e) => setDraft({ ...draft, unit: e.target.value as Unit })}>
                        {Object.entries(units).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select></label>
                      <label>Đơn giá (đ)<input className={inputStyle} required inputMode="decimal"
                        value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} /></label>
                      <label>Hiệu lực từ<input className={inputStyle} required type="date" min="1000-01-01" max="9999-12-31"
                        value={draft.effectiveFrom} onChange={(e) => setDraft({ ...draft, effectiveFrom: e.target.value })} /></label>
                      <label>Hiệu lực đến<input className={inputStyle} required type="date" min={draft.effectiveFrom || '1000-01-01'} max="9999-12-31"
                        value={draft.effectiveTo} onChange={(e) => setDraft({ ...draft, effectiveTo: e.target.value })} /></label>
                    </fieldset>
                    {saveError && <p className="mt-3 text-danger-700" role="alert">{saveError}</p>}
                    <Button className="mt-3" type="submit" loading={saving} disabled={previewing}>Lưu phí dịch vụ</Button>
                  </form>
                </Card>
                <Card>
                  <h2 className="font-semibold">Các phí đã cài</h2>
                  {list.fees.length ? (
                    <ul className="mt-2 divide-y">
                      {list.fees.map((fee) => (
                        <li key={fee.id} className="py-2">
                          <strong>{fee.name}</strong> · {money(fee.price)}/{units[fee.unit].toLowerCase()} · {fee.effectiveFrom.slice(0, 10)} – {fee.effectiveTo.slice(0, 10)}
                        </li>
                      ))}
                    </ul>
                  ) : <p>Chưa có phí dịch vụ.</p>}
                </Card>
                <Card>
                  <h2 className="font-semibold">Xem trước tổng phí</h2>
                  <form onSubmit={calculate}>
                    <fieldset disabled={previewing || saving} className="mt-2 grid gap-3 sm:grid-cols-3">
                      <label>Ngày tính phí<input className={inputStyle} required type="date" min="1000-01-01" max="9999-12-31"
                        value={sample.date} onChange={(e) => { setSample({ ...sample, date: e.target.value }); setPreview(null) }} /></label>
                      <label>Số phòng<input className={inputStyle} required type="number" min="0" max="100000"
                        value={sample.rooms} onChange={(e) => { setSample({ ...sample, rooms: e.target.value }); setPreview(null) }} /></label>
                      <label>Số người<input className={inputStyle} required type="number" min="0" max="100000"
                        value={sample.people} onChange={(e) => { setSample({ ...sample, people: e.target.value }); setPreview(null) }} /></label>
                    </fieldset>
                    <Button className="mt-3" type="submit" loading={previewing} disabled={saving}>Tính thử</Button>
                  </form>
                  {previewError && <p className="mt-3 text-danger-700" role="alert">{previewError}</p>}
                  {preview && (
                    <div className="mt-3" aria-live="polite">
                      {preview.fees.length ? (
                        <ul>
                          {preview.fees.map((fee) => (
                            <li key={fee.id}>{fee.name} · {fee.quantity} × {money(fee.price)} = {money(fee.subtotal)}</li>
                          ))}
                        </ul>
                      ) : <p>Không có phí hiệu lực vào ngày này.</p>}
                      <p className="font-semibold">Tổng phí: {money(preview.total)}</p>
                    </div>
                  )}
                </Card>
              </>
            )}
        </div>
      </section>
    </Layout>
  )
}
