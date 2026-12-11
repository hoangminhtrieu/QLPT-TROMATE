import { FormEvent, useEffect, useState } from 'react'
import axios from 'axios'
import { Banner as AstryxBanner } from '@astryxdesign/core/Banner'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../services/authContext'

interface HouseItem {
  id: number
  name: string
}

interface RoomItem {
  id: number
  roomNumber: string
  house: { id: number; name: string }
}

interface MeterItem {
  id: number
  type: 'ELECTRIC' | 'WATER'
  meterCode: string
  billingMode: 'METERED' | 'PER_PERSON'
  alertThresholdPct: number
  status: string
}

interface ReadingItem {
  id: number
  periodMonth: string
  previousIndex: number
  currentIndex: number
  consumption: number
  isReset: boolean
  resetReason?: string | null
  anomalyFlag: boolean
  anomalyDetail?: string | null
  recordedAt: string
  meter: { id: number; meterCode: string; type: string }
}

interface AdjustmentItem {
  id: number
  periodMonth: string
  description: string
  amount: number
}

interface TenantContract {
  id: number
  room: { roomNumber: string; house: { name: string } }
}

export default function UtilitiesPage() {
  const { user } = useAuth()
  const isLandlord = user?.roles?.includes('LANDLORD')

  const [rooms, setRooms] = useState<RoomItem[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null)
  const [meters, setMeters] = useState<MeterItem[]>([])
  const [readings, setReadings] = useState<ReadingItem[]>([])
  const [adjustments, setAdjustments] = useState<AdjustmentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Meter form
  const [meterType, setMeterType] = useState<'ELECTRIC' | 'WATER'>('ELECTRIC')
  const [meterCode, setMeterCode] = useState('')
  const [billingMode, setBillingMode] = useState<'METERED' | 'PER_PERSON'>('METERED')
  const [startedAt, setStartedAt] = useState(new Date().toISOString().slice(0, 10))

  // Reading form
  const [selectedMeterId, setSelectedMeterId] = useState<number | ''>('')
  const [periodMonth, setPeriodMonth] = useState(new Date().toISOString().slice(0, 7))
  const [previousIndex, setPreviousIndex] = useState<number>(0)
  const [prevSource, setPrevSource] = useState<string>('Chưa có kỳ trước (mặc định 0)')
  const [currentIndex, setCurrentIndex] = useState('')
  const [isReset, setIsReset] = useState(false)
  const [resetReason, setResetReason] = useState('')
  const [resetEvidence, setResetEvidence] = useState('')

  // Adjustment form
  const [adjDesc, setAdjDesc] = useState('')
  const [adjAmount, setAdjAmount] = useState('')

  // Tenant view state
  const [tenantContracts, setTenantContracts] = useState<TenantContract[]>([])
  const [selectedContractId, setSelectedContractId] = useState<number | null>(null)
  const [tenantData, setTenantData] = useState<any>(null)

  const loadLandlordRooms = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get('/api/v1/contracts/owner')
      const roomList: RoomItem[] = res.data?.data?.rooms || []
      setRooms(roomList)
      if (roomList.length > 0) {
        setSelectedRoomId(roomList[0].id)
      } else {
        // Fallback: load houses if no workbench rooms
        const hRes = await axios.get<{ data: HouseItem[] }>('/api/v1/houses')
        if ((hRes.data?.data || []).length === 0) {
          setRooms([])
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải danh sách phòng')
    } finally {
      setLoading(false)
    }
  }

  const loadRoomHistory = async (roomId: number, keepMeterId?: number | '') => {
    setError(null)
    try {
      const res = await axios.get(`/api/v1/utilities/rooms/${roomId}/history`)
      const data = res.data?.data
      const meterList: MeterItem[] = data?.meters || []
      setMeters(meterList)
      setReadings(data?.readings || [])
      setAdjustments(data?.adjustments || [])
      if (meterList.length > 0) {
        const candidate = keepMeterId ?? selectedMeterId
        const nextId = meterList.some((m) => m.id === Number(candidate)) ? Number(candidate) : meterList[0].id
        setSelectedMeterId(nextId)
        await loadPreviousReading(roomId, nextId)
      } else {
        setSelectedMeterId('')
        setPreviousIndex(0)
        setPrevSource('Chưa có kỳ trước (mặc định 0)')
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải lịch sử điện nước')
    }
  }

  const loadPreviousReading = async (roomId: number, meterId: number) => {
    try {
      const res = await axios.get(`/api/v1/utilities/rooms/${roomId}/previous?meterId=${meterId}`)
      const d = res.data?.data
      setPreviousIndex(d?.previousIndex ?? 0)
      setPrevSource(
        d?.sourceReading
          ? `Tự động từ kỳ ${d.sourceReading.periodMonth} (ID #${d.sourceReading.id})`
          : 'Chưa có kỳ trước (mặc định 0)',
      )
    } catch {
      setPreviousIndex(0)
    }
  }

  const loadTenantContracts = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get('/api/v1/contracts/mine')
      const list: TenantContract[] = res.data?.data || []
      setTenantContracts(list)
      if (list.length > 0) setSelectedContractId(list[0].id)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tải hợp đồng của bạn')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isLandlord) {
      void loadLandlordRooms()
    } else {
      void loadTenantContracts()
    }
  }, [isLandlord])

  useEffect(() => {
    if (isLandlord && selectedRoomId) {
      void loadRoomHistory(selectedRoomId)
    }
  }, [isLandlord, selectedRoomId])

  useEffect(() => {
    if (isLandlord && selectedRoomId && selectedMeterId) {
      void loadPreviousReading(selectedRoomId, Number(selectedMeterId))
    }
  }, [isLandlord, selectedRoomId, selectedMeterId])

  useEffect(() => {
    if (!isLandlord && selectedContractId) {
      axios
        .get(`/api/v1/utilities/tenant/contracts/${selectedContractId}`)
        .then((res) => setTenantData(res.data?.data))
        .catch((err) => setError(err.response?.data?.error?.message || 'Không thể tải dữ liệu điện nước'))
    }
  }, [isLandlord, selectedContractId])

  const handleCreateMeter = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedRoomId) return
    setError(null)
    setSuccessMsg(null)
    try {
      await axios.post('/api/v1/utilities/meters', {
        roomId: selectedRoomId,
        type: meterType,
        meterCode: meterCode.trim(),
        billingMode: meterType === 'WATER' ? billingMode : 'METERED',
        startedAt,
      })
      setMeterCode('')
      setSuccessMsg('Đã tạo đồng hồ thành công')
      await loadRoomHistory(selectedRoomId)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể tạo đồng hồ')
    }
  }

  const handleRecordReading = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedRoomId || !selectedMeterId) return
    setError(null)
    setSuccessMsg(null)
    try {
      const res = await axios.post('/api/v1/utilities/readings', {
        meterId: Number(selectedMeterId),
        periodMonth,
        currentIndex: Number(currentIndex),
        isReset,
        resetReason: isReset ? resetReason : undefined,
        resetEvidence: isReset ? resetEvidence : undefined,
      })
      const created = res.data?.data
      setCurrentIndex('')
      setIsReset(false)
      setResetReason('')
      setResetEvidence('')
      setSuccessMsg(
        created?.anomalyFlag
          ? `Đã ghi chỉ số. Cảnh báo bất thường: ${created.anomalyDetail}`
          : 'Đã ghi chỉ số thành công',
      )
      await loadRoomHistory(selectedRoomId, selectedMeterId)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể ghi chỉ số')
    }
  }

  const handleAddAdjustment = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedRoomId) return
    setError(null)
    setSuccessMsg(null)
    try {
      await axios.post('/api/v1/utilities/adjustments', {
        roomId: selectedRoomId,
        periodMonth,
        description: adjDesc.trim(),
        amount: Number(adjAmount),
      })
      setAdjDesc('')
      setAdjAmount('')
      setSuccessMsg('Đã thêm khoản điều chỉnh theo kỳ')
      await loadRoomHistory(selectedRoomId)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Không thể thêm điều chỉnh')
    }
  }

  const role = isLandlord ? 'landlord' : 'tenant'

  return (
    <Layout
      role={role as any}
      breadcrumbs={[{ label: 'Bảng điều khiển', to: '/dashboard' }, { label: 'Điện nước & chỉ số' }]}
    >
      <section className="py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Quản lý điện nước & chỉ số</h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? 'Tạo đồng hồ, ghi chỉ số theo kỳ, đối chiếu kỳ trước, xử lý reset và phụ phí/giảm trừ.'
                : 'Xem minh bạch chỉ số cũ mới, công thức và đơn giá áp dụng cho phòng của bạn.'}
            </p>
          </div>

          {error && <ErrorMessage message={error} />}
          {successMsg && <AstryxBanner status="success" title={successMsg} className="rounded-xl" />}

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" role="status" aria-label="Đang tải dữ liệu điện nước">
              {[1, 2].map((i) => (
                <Card key={i} className="space-y-3">
                  <Skeleton height={22} width="55%" />
                  <Skeleton height={40} width="100%" />
                  <Skeleton height={40} width="100%" />
                </Card>
              ))}
            </div>
          ) : isLandlord ? (
            rooms.length === 0 ? (
              <EmptyState
                title="Chưa có phòng nào"
                description="Hãy tạo khu trọ và phòng ở mục Quản lý khu trọ trước khi gắn đồng hồ điện nước."
              />
            ) : (
              <>
                <Card>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Chọn phòng</label>
                  <select
                    value={selectedRoomId ?? ''}
                    onChange={(e) => setSelectedRoomId(Number(e.target.value))}
                    className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.house.name} — Phòng {r.roomNumber}
                      </option>
                    ))}
                  </select>
                </Card>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* US-051 & US-052: Tạo đồng hồ */}
                  <Card>
                    <h2 className="text-base font-bold text-slate-900 mb-3">Tạo đồng hồ điện / nước</h2>
                    <form onSubmit={handleCreateMeter} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">Loại</label>
                          <select
                            value={meterType}
                            onChange={(e) => setMeterType(e.target.value as 'ELECTRIC' | 'WATER')}
                            className="w-full px-3 py-2 border rounded-lg text-sm"
                          >
                            <option value="ELECTRIC">Điện (kWh)</option>
                            <option value="WATER">Nước</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">Mã đồng hồ *</label>
                          <input
                            type="text"
                            value={meterCode}
                            onChange={(e) => setMeterCode(e.target.value)}
                            aria-label="Mã đồng hồ"
                            placeholder="VD: E-P101"
                            required
                            className="w-full px-3 py-2 border rounded-lg text-sm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {meterType === 'WATER' && (
                          <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">Kiểu tính nước</label>
                            <select
                              value={billingMode}
                              onChange={(e) => setBillingMode(e.target.value as 'METERED' | 'PER_PERSON')}
                              className="w-full px-3 py-2 border rounded-lg text-sm"
                            >
                              <option value="METERED">Theo đồng hồ (m³)</option>
                              <option value="PER_PERSON">Theo đầu người</option>
                            </select>
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">Ngày bắt đầu *</label>
                          <input
                            type="date"
                            aria-label="Ngày bắt đầu"
                            value={startedAt}
                            onChange={(e) => setStartedAt(e.target.value)}
                            required
                            className="w-full px-3 py-2 border rounded-lg text-sm"
                          />
                        </div>
                      </div>
                      <Button type="submit">Thêm đồng hồ</Button>
                    </form>
                  </Card>

                  {/* US-053..056 & US-060: Ghi chỉ số */}
                  <Card>
                    <h2 className="text-base font-bold text-slate-900 mb-3">Ghi chỉ số theo kỳ</h2>
                    {meters.length === 0 ? (
                      <p className="text-sm text-slate-500">Phòng này chưa có đồng hồ. Hãy tạo đồng hồ bên cạnh.</p>
                    ) : (
                      <form onSubmit={handleRecordReading} className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">Đồng hồ</label>
                            <select
                              value={selectedMeterId}
                              onChange={(e) => setSelectedMeterId(Number(e.target.value))}
                              className="w-full px-3 py-2 border rounded-lg text-sm"
                            >
                              {meters.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.meterCode} ({m.type})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">Kỳ (YYYY-MM)</label>
                            <input
                              type="month"
                              aria-label="Kỳ (YYYY-MM)"
                              value={periodMonth}
                              onChange={(e) => setPeriodMonth(e.target.value)}
                              required
                              className="w-full px-3 py-2 border rounded-lg text-sm"
                            />
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                          Chỉ số kỳ trước: <strong className="text-slate-900">{previousIndex}</strong> · {prevSource}
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">Chỉ số mới *</label>
                          <input
                            type="number"
                            step="any"
                            value={currentIndex}
                            onChange={(e) => setCurrentIndex(e.target.value)}
                            required
                            className="w-full px-3 py-2 border rounded-lg text-sm"
                          />
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-700">
                          <input type="checkbox" checked={isReset} onChange={(e) => setIsReset(e.target.checked)} />
                          <span>Reset / thay đồng hồ mới</span>
                        </label>

                        {isReset && (
                          <div className="grid grid-cols-2 gap-3">
                            <input
                              type="text"
                              value={resetReason}
                              onChange={(e) => setResetReason(e.target.value)}
                              placeholder="Lý do reset *"
                              required
                              className="px-3 py-2 border rounded-lg text-sm"
                            />
                            <input
                              type="text"
                              value={resetEvidence}
                              onChange={(e) => setResetEvidence(e.target.value)}
                              placeholder="Bằng chứng (mã biên bản/ảnh) *"
                              required
                              className="px-3 py-2 border rounded-lg text-sm"
                            />
                          </div>
                        )}

                        <Button type="submit">Lưu chỉ số</Button>
                      </form>
                    )}
                  </Card>
                </div>

                {/* US-058: Phụ phí / Giảm trừ */}
                <Card>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Phụ phí / Giảm trừ theo kỳ</h2>
                  <form onSubmit={handleAddAdjustment} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Kỳ</label>
                      <input type="month" aria-label="Kỳ ghi chỉ số" value={periodMonth} onChange={(e) => setPeriodMonth(e.target.value)} required className="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">Mô tả *</label>
                      <input type="text" aria-label="Mô tả điều chỉnh" value={adjDesc} onChange={(e) => setAdjDesc(e.target.value)} placeholder="VD: Phụ phí sửa ống nước hoặc -Giảm trừ" required className="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <div className="flex gap-2">
                      <input type="number" aria-label="Số tiền điều chỉnh" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} placeholder="Số tiền (+/-)" required className="w-full px-3 py-2 border rounded-lg text-sm" />
                      <Button type="submit">Thêm</Button>
                    </div>
                  </form>
                </Card>

                {/* US-057: Lịch sử chỉ số */}
                <Card>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Bảng lịch sử điện nước</h2>
                  {readings.length === 0 ? (
                    <p className="text-sm text-slate-500">Chưa có chỉ số nào được ghi nhận.</p>
                  ) : (
                    <div className="tm-table-wrap">
                      <table className="tm-table">
                        <thead>
                          <tr>
                            <th>Kỳ</th>
                            <th>Đồng hồ</th>
                            <th>Cũ</th>
                            <th>Mới</th>
                            <th>Tiêu thụ</th>
                            <th>Ghi chú / Cảnh báo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {readings.map((r) => (
                            <tr key={r.id}>
                              <td className="font-semibold text-slate-900">{r.periodMonth}</td>
                              <td>{r.meter.meterCode} ({r.meter.type})</td>
                              <td>{r.previousIndex}</td>
                              <td>{r.currentIndex}</td>
                              <td className="font-bold text-[#0F2942]">{r.consumption}</td>
                              <td className="space-x-1">
                                {r.isReset && <Badge label={`Reset: ${r.resetReason}`} variant="info" />}
                                {r.anomalyFlag && <Badge label={r.anomalyDetail || 'Bất thường'} variant="error" />}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {adjustments.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Điều chỉnh theo kỳ</h3>
                      <ul className="space-y-1 text-sm">
                        {adjustments.map((a) => (
                          <li key={a.id} className="flex justify-between">
                            <span>[{a.periodMonth}] {a.description}</span>
                            <span className={a.amount >= 0 ? 'text-slate-900 font-medium' : 'text-emerald-700 font-medium'}>
                              {a.amount.toLocaleString('vi-VN')} đ
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              </>
            )
          ) : tenantContracts.length === 0 ? (
            <EmptyState title="Bạn chưa tham gia hợp đồng nào" description="Chỉ số điện nước sẽ hiển thị khi bạn có hợp đồng thuê." />
          ) : (
            <Card>
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Chọn hợp đồng</label>
                <select
                  value={selectedContractId ?? ''}
                  onChange={(e) => setSelectedContractId(Number(e.target.value))}
                  className="px-3 py-2 border rounded-lg text-sm"
                >
                  {tenantContracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.room.house.name} — Phòng {c.room.roomNumber}
                    </option>
                  ))}
                </select>
              </div>
              {tenantData && (
                <div className="tm-table-wrap">
                  <table className="tm-table">
                    <thead>
                      <tr>
                        <th>Kỳ</th>
                        <th>Loại</th>
                        <th>Chỉ số cũ → mới</th>
                        <th>Công thức</th>
                        <th>Tạm tính</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(tenantData.readings || []).map((r: any) => (
                        <tr key={r.id}>
                          <td className="font-semibold text-slate-900">{r.periodMonth}</td>
                          <td><Badge label={r.meter.type} variant={r.meter.type === 'ELECTRIC' ? 'warning' : 'cyan'} /></td>
                          <td>{r.previousIndex} → {r.currentIndex}</td>
                          <td className="font-mono text-xs">{r.formula}</td>
                          <td className="font-bold text-[#0F2942]">{Number(r.estimatedAmount).toLocaleString('vi-VN')} đ</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>
      </section>
    </Layout>
  )
}
