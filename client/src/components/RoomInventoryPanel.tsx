import { FormEvent, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import Button from './Button'
import Card from './Card'
import ErrorMessage from './ErrorMessage'
import Spinner from './Spinner'
import { roomError } from '../services/roomApiError'

type Asset = { name: string; quantity: number }
type Inventory = { amenities: string[]; assets: Asset[] }
type Handover = { id: number; handoverOn: string; confirmedBy: string; inventory: Inventory }
type RoomInventory = { inventory: Inventory; handovers: Handover[] }
const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })

function InventoryForm({ inventory, pending, onSave }: {
  inventory: Inventory
  pending: boolean
  onSave: (inventory: Inventory) => void
}) {
  const [assets, setAssets] = useState(inventory.assets.map((asset, id) => ({ ...asset, id })))
  const nextId = useRef(assets.length)

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSave({
      amenities: String(form.get('amenities')).split('\n').map((line) => line.trim()).filter(Boolean),
      assets: assets.map(({ id }) => ({ name: String(form.get(`name-${id}`)).trim(), quantity: Number(form.get(`quantity-${id}`)) })),
    })
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <label className="label">Tiện ích (mỗi dòng một mục)
        <textarea name="amenities" rows={3} maxLength={10100} defaultValue={inventory.amenities.join('\n')} className="input-field mt-1" />
      </label>
      <fieldset className="space-y-3">
        <legend className="label">Nội thất và tài sản</legend>
        {assets.map((asset, index) => (
          <div key={asset.id} className="flex flex-wrap items-end gap-2">
            <label className="label mb-0 min-w-32 flex-1">Tên tài sản {index + 1}
              <input name={`name-${asset.id}`} defaultValue={asset.name} maxLength={100} required className="input-field mt-1" />
            </label>
            <label className="label mb-0 w-24">Số lượng
              <input name={`quantity-${asset.id}`} type="number" min={1} max={2_147_483_647} step={1} defaultValue={asset.quantity} required className="input-field mt-1" />
            </label>
            <Button type="button" variant="secondary" disabled={pending} aria-label={`Bỏ tài sản ${index + 1}`} onClick={() => setAssets((current) => current.filter(({ id }) => id !== asset.id))}>Bỏ mục</Button>
          </div>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" disabled={pending || assets.length >= 100} onClick={() => {
          const id = nextId.current++
          setAssets((current) => [...current, { id, name: '', quantity: 1 }])
        }}>Thêm tài sản</Button>
        <Button type="submit" loading={pending}>Lưu kiểm kê</Button>
      </div>
    </form>
  )
}

export default function RoomInventoryPanel({ url, roomNumber, onClose }: {
  url: string
  roomNumber: string
  onClose: () => void
}) {
  const [record, setRecord] = useState<RoomInventory | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const inventoryUrl = `${url}/inventory`

  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: RoomInventory }>(inventoryUrl, { signal: controller.signal })
      .then(({ data }) => { setRecord(data.data); setError('') })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(roomError(reason)) })
    return () => controller.abort()
  }, [inventoryUrl, reload])

  async function save(action: () => Promise<unknown>, noticeText: string) {
    setPending(true)
    setError('')
    setNotice('')
    try {
      await action()
      const { data } = await axios.get<{ data: RoomInventory }>(inventoryUrl)
      setRecord(data.data)
      setNotice(noticeText)
      return true
    } catch (reason) {
      setError(roomError(reason))
      return false
    } finally {
      setPending(false)
    }
  }

  async function createHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    if (await save(() => axios.post(`${url}/handovers`, Object.fromEntries(fields)), 'Đã lưu biên bản bàn giao.')) form.reset()
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg">Kiểm kê phòng {roomNumber}</h2>
        <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Đóng kiểm kê</Button>
      </div>
      {error && <div role="alert"><ErrorMessage message={error} onRetry={() => setReload((version) => version + 1)} /></div>}
      {notice && <p role="status" className="text-sm text-teal-800">{notice}</p>}
      {record ? (
        <>
          <InventoryForm inventory={record.inventory} pending={pending} onSave={(inventory) => void save(
            () => axios.put(inventoryUrl, inventory), 'Đã lưu tiện ích và tài sản.',
          )} />
          <section aria-labelledby="handover-title" className="space-y-3 border-t border-slate-200 pt-5">
            <h3 id="handover-title">Biên bản bàn giao</h3>
            <p className="text-sm text-slate-600">Biên bản lưu lại danh sách vật dụng đã lưu tại thời điểm lập.</p>
            <form onSubmit={(event) => void createHandover(event)} className="grid gap-3 sm:grid-cols-2">
              <label className="label">Ngày bàn giao
                <input type="date" name="handoverOn" required className="input-field mt-1" />
              </label>
              <label className="label">Người xác nhận
                <input type="text" name="confirmedBy" maxLength={100} required className="input-field mt-1" />
              </label>
              <div><Button type="submit" loading={pending}>Lập biên bản</Button></div>
            </form>
            {record.handovers.length === 0 ? <p className="text-sm text-slate-600">Chưa có biên bản bàn giao.</p> : (
              <ul className="space-y-2">
                {record.handovers.map((handover) => (
                  <li key={handover.id}>
                    <details className="rounded-lg border border-slate-200 p-3 text-sm">
                      <summary className="cursor-pointer break-words font-semibold">
                        Biên bản #{handover.id} · {date.format(new Date(handover.handoverOn))} · {handover.confirmedBy}
                      </summary>
                      <p className="mt-2 break-words">Tiện ích: {handover.inventory.amenities.join(', ') || 'Chưa ghi nhận'}</p>
                      <p className="mt-2 font-semibold">Tài sản</p>
                      {handover.inventory.assets.length > 0 ? (
                        <ul className="list-disc break-words pl-5">
                          {handover.inventory.assets.map((asset, index) => <li key={index}>{asset.name} × {asset.quantity}</li>)}
                        </ul>
                      ) : <p>Chưa ghi nhận tài sản.</p>}
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : !error && <Spinner />}
    </Card>
  )
}
