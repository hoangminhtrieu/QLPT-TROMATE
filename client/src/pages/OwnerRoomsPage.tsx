import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'
import RoomInventoryPanel from '../components/RoomInventoryPanel'
import RoomPhotosPanel from '../components/RoomPhotosPanel'
import OneClickSyncModal from '../components/OneClickSyncModal'
import Spinner from '../components/Spinner'
import { roomError } from '../services/roomApiError'

type Room = {
  id: number
  roomNumber: string
  monthlyRent: number
  area: number | null
  capacity: number | null
  status: string
  isHidden: boolean
  description: string | null
  missingListingFields: ('monthlyRent' | 'area' | 'photos')[]
}
type HouseRooms = { id: number; name: string; rooms: Room[] }
type Lease = { id: number; startDate: string; endDate: string | null; monthlyRent: number; status: string }

const roomStatuses: Record<string, { text: string; className: string }> = {
  AVAILABLE: { text: 'Phòng trống', className: 'badge-success' },
  OCCUPIED: { text: 'Đang thuê', className: 'badge-primary' },
  MAINTENANCE: { text: 'Bảo trì', className: 'badge-warning' },
}
const listingFieldLabels = { monthlyRent: 'giá thuê', area: 'diện tích', photos: 'ảnh phòng' }
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })

function RoomEditor({ room, pending, onSave, onClose }: {
  room: Room | null
  pending: boolean
  onSave: (data: FormData) => void
  onClose: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])

  return (
    <Card>
      <h2 ref={heading} tabIndex={-1} className="scroll-mt-20 text-lg">{room ? `Sửa phòng ${room.roomNumber}` : 'Thêm phòng'}</h2>
      <form className="mt-4 space-y-4" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        onSave(new FormData(event.currentTarget))
      }}>
        <div className="grid gap-4 sm:grid-cols-3">
          {!room && <label className="label">Số phòng<input name="roomNumber" required maxLength={50} className="input-field mt-1" /></label>}
          <label className="label">Giá thuê / tháng (₫)<input name="monthlyRent" type="number" min={0} step="any" required defaultValue={room?.monthlyRent} className="input-field mt-1" /></label>
          <label className="label">Diện tích (m²)<input name="area" type="number" min={0} max={3.4e38} step="any" required={!room} defaultValue={room?.area ?? ''} className="input-field mt-1" /></label>
          {room && (
            <label className="label">Sức chứa (người)<input name="capacity" type="number" min={1} max={2_147_483_647} step={1} defaultValue={room.capacity ?? ''} className="input-field mt-1" /></label>
          )}
        </div>
        {room && <label className="label">Mô tả<textarea name="description" rows={3} maxLength={4000} defaultValue={room.description ?? ''} className="input-field mt-1" /></label>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={pending}>Lưu phòng</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Hủy</Button>
        </div>
      </form>
    </Card>
  )
}

function RoomHistory({ room, baseUrl, onClose }: { room: Room; baseUrl: string; onClose: () => void }) {
  const [leases, setLeases] = useState<Lease[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: Lease[] }>(`${baseUrl}/${room.id}/history`, { signal: controller.signal })
      .then(({ data }) => setLeases(data.data))
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(roomError(reason)) })
    return () => controller.abort()
  }, [baseUrl, room.id])

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Lịch sử phòng {room.roomNumber}</h2>
        <Button type="button" variant="secondary" onClick={onClose}>Đóng lịch sử</Button>
      </div>
      {error ? <ErrorMessage message={error} /> : leases === null ? <Spinner /> : leases.length === 0 ? (
        <EmptyState title="Chưa có hợp đồng" description="Hợp đồng của phòng sẽ xuất hiện theo ngày bắt đầu." />
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {leases.map((lease) => (
            <li key={lease.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold">Hợp đồng #{lease.id}</p>
                <p>{date.format(new Date(lease.startDate))} – {lease.endDate ? date.format(new Date(lease.endDate)) : 'Chưa có ngày kết thúc'}</p>
              </div>
              <div>{money.format(lease.monthlyRent)} / tháng · {lease.status}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function OwnerRoomManagement({ houseId }: { houseId: string }) {
  const baseUrl = `/api/v1/houses/${houseId}/rooms`
  const [house, setHouse] = useState<HouseRooms | null>(null)
  const [reload, setReload] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [editor, setEditor] = useState<Room | 'create' | null>(null)
  const [history, setHistory] = useState<Room | null>(null)
  const [panel, setPanel] = useState<{ kind: 'photos' | 'inventory'; room: Room } | null>(null)
  const [syncRoomId, setSyncRoomId] = useState<number | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: HouseRooms }>(baseUrl, { signal: controller.signal })
      .then(({ data }) => { setHouse(data.data); setLoadError('') })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setLoadError(roomError(reason)) })
    return () => controller.abort()
  }, [baseUrl, reload])
  useEffect(() => {
    if (panel) panelRef.current?.focus()
  }, [panel])

  function openEditor(next: typeof editor) {
    setEditor(next)
    setError('')
    setMessage('')
  }

  async function runAction(action: () => Promise<unknown>, success: string, closeEditor = false) {
    setPending(true)
    setError('')
    setMessage('')
    try {
      await action()
      if (closeEditor) setEditor(null)
      setMessage(success)
      setReload((version) => version + 1)
    } catch (reason) {
      setError(roomError(reason))
    } finally {
      setPending(false)
    }
  }

  function saveRoom(form: FormData) {
    const monthlyRent = Number(form.get('monthlyRent'))
    if (editor === 'create') {
      void runAction(() => axios.post(baseUrl, {
        roomNumber: String(form.get('roomNumber')), monthlyRent, area: Number(form.get('area')),
      }), 'Đã thêm phòng.', true)
    } else if (editor) {
      const capacity = form.get('capacity')
      const rawArea = String(form.get('area') ?? '').trim()
      void runAction(() => axios.put(`${baseUrl}/${editor.id}`, {
        monthlyRent,
        area: rawArea === '' ? null : Number(rawArea),
        description: String(form.get('description')).trim() || null,
        capacity: capacity ? Number(capacity) : null,
      }), 'Đã cập nhật phòng.', true)
    }
  }

  return (
    <Layout breadcrumbs={[{ label: 'Quản lý khu trọ', to: '/houses' }, { label: 'Phòng' }]}>
      <div className="page-container py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/houses" className="text-sm font-medium text-teal-700 hover:underline">Về danh sách khu trọ</Link>
            <h1 className="mt-2 text-2xl">{house ? `Phòng · ${house.name}` : 'Quản lý phòng'}</h1>
          </div>
          {house && <Button type="button" disabled={pending} onClick={() => openEditor('create')}>Thêm phòng</Button>}
        </div>
        <div className="space-y-5">
          {loadError && <ErrorMessage message={loadError} onRetry={() => setReload((version) => version + 1)} />}
          {error && <div role="alert"><ErrorMessage message={error} /></div>}
          {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
          {editor && <RoomEditor key={editor === 'create' ? editor : editor.id} room={editor === 'create' ? null : editor} pending={pending} onSave={saveRoom} onClose={() => openEditor(null)} />}
          {history && <RoomHistory key={history.id} baseUrl={baseUrl} room={history} onClose={() => setHistory(null)} />}
          {panel && (
            <div ref={panelRef} tabIndex={-1} className="scroll-mt-20 outline-none">
              {panel.kind === 'photos' ? (
                <RoomPhotosPanel key={panel.room.id} url={`${baseUrl}/${panel.room.id}`} roomNumber={panel.room.roomNumber}
                  onClose={() => setPanel(null)} onChange={() => setReload((version) => version + 1)} />
              ) : (
                <RoomInventoryPanel key={panel.room.id} url={`${baseUrl}/${panel.room.id}`} roomNumber={panel.room.roomNumber} onClose={() => setPanel(null)} />
              )}
            </div>
          )}

          {!house && !loadError && <Spinner />}
          {house && house.rooms.length === 0 && (
            <EmptyState title="Khu trọ chưa có phòng" description="Chọn Thêm phòng để bắt đầu quản lý phòng tại khu trọ này." />
          )}
          {house && house.rooms.length > 0 && (
            <section aria-labelledby="room-plan">
              <h2 id="room-plan" className="mb-3 text-xl">Sơ đồ phòng</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {house.rooms.map((room) => {
                  const status = roomStatuses[room.status] ?? { text: room.status, className: 'badge-neutral' }
                  const canMaintain = room.status === 'AVAILABLE' || room.status === 'MAINTENANCE'
                  const missing = room.missingListingFields.map((field) => listingFieldLabels[field])
                  return (
                    <Card key={room.id} className="min-w-0 border border-slate-200">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="break-all">Phòng {room.roomNumber}</h3>
                        <span className={status.className}>{status.text}</span>
                      </div>
                      <p className="mt-3 text-sm text-slate-800">{money.format(room.monthlyRent)} / tháng</p>
                      <p className="mt-1 text-sm text-slate-600">{room.area === null ? 'Chưa có diện tích' : `${room.area} m²`}{room.capacity ? ` · ${room.capacity} người` : ''}</p>
                      {room.description && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{room.description}</p>}
                      {room.isHidden && <p className="mt-2 text-sm font-medium text-slate-700">Đã đánh dấu ẩn</p>}
                      {missing.length > 0 && <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-sm text-amber-900">Cần bổ sung {missing.join(', ')} trước khi đăng tin.</p>}
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                        <Button type="button" variant="secondary" disabled={pending} onClick={() => openEditor(room)}>Sửa</Button>
                        <Button type="button" variant="secondary" onClick={() => setHistory(room)}>Lịch sử</Button>
                        <Button type="button" variant="secondary" onClick={() => setPanel({ kind: 'photos', room })}>Ảnh phòng</Button>
                        <Button type="button" variant="secondary" onClick={() => setPanel({ kind: 'inventory', room })}>Kiểm kê</Button>
                        {room.status === 'AVAILABLE' && !room.isHidden && (
                          <Button type="button" size="sm" onClick={() => setSyncRoomId(room.id)}>
                            Đăng tin 1 chạm
                          </Button>
                        )}
                        <Button type="button" variant="secondary" disabled={pending} onClick={() => void runAction(
                          () => axios.patch(`${baseUrl}/${room.id}/visibility`, { isHidden: !room.isHidden }),
                          room.isHidden ? 'Đã bỏ đánh dấu ẩn phòng.' : 'Đã ẩn phòng khỏi danh sách cho thuê công khai.',
                        )}>{room.isHidden ? 'Bỏ đánh dấu ẩn' : 'Đánh dấu ẩn'}</Button>
                        {canMaintain && (
                          <Button type="button" variant="secondary" disabled={pending} onClick={() => void runAction(
                            () => axios.patch(`${baseUrl}/${room.id}/maintenance`, { maintenance: room.status !== 'MAINTENANCE' }),
                            room.status === 'MAINTENANCE' ? 'Đã kết thúc bảo trì.' : 'Đã đánh dấu bảo trì.',
                          )}>{room.status === 'MAINTENANCE' ? 'Kết thúc bảo trì' : 'Bảo trì'}</Button>
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            </section>
          )}
        </div>
      </div>
      <OneClickSyncModal
        roomId={syncRoomId}
        onClose={() => setSyncRoomId(null)}
        onPublished={() => setMessage('Đã đồng bộ và xuất bản tin đăng 1 chạm lên Marketplace.')}
      />
    </Layout>
  )
}

export default function OwnerRoomsPage() {
  const { id = '' } = useParams()
  return <OwnerRoomManagement key={id} houseId={id} />
}
