import { useEffect, useRef, useState, FormEvent } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import { MapPinIcon } from '../components/Icons'
import HouseBankAccountForm from '../components/HouseBankAccountForm'

interface House {
  id: number
  name: string
  address: string
  latitude?: number
  longitude?: number
  status: string
  createdAt: string
}

const HOUSES_URL = '/api/v1/houses'
type HouseStatusFilter = '' | 'ACTIVE' | 'INACTIVE'
const firstPage = { name: '', status: '' as HouseStatusFilter, page: 1 }

interface HousePage {
  houses: House[]
  pagination: { page: number; pageSize: number; totalCount: number; totalPages: number }
}

interface HouseInput {
  name: string
  address: string
  latitude?: number
  longitude?: number
}

type FieldErrors = Partial<Record<keyof HouseInput, string[]>>

export default function HousesPage() {
  const navigate = useNavigate()
  const [list, setList] = useState<HousePage | null>(null)
  const [query, setQuery] = useState(firstPage)
  const [searchName, setSearchName] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [listError, setListError] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [confirmationId, setConfirmationId] = useState<number | null>(null)
  const [bankAccountHouseId, setBankAccountHouseId] = useState<number | null>(null)
  const [deactivating, setDeactivating] = useState(false)
  const [deactivationError, setDeactivationError] = useState<string | null>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const latitudeInput = useRef<HTMLInputElement>(null)
  const longitudeInput = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setListError(false)
    void axios.get<{ data: HousePage }>(`${HOUSES_URL}/search`, {
      params: { ...query, status: query.status || undefined },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!controller.signal.aborted) setList(data.data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setListError(true)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [query])

  useEffect(() => {
    if (showForm) nameInput.current?.focus()
  }, [showForm, editingId])

  const controlsLocked = submitting || confirmationId !== null || bankAccountHouseId !== null
  const hasFilters = Boolean(query.name || query.status)
  const pagination = list?.pagination
  const refreshList = () => setQuery((previous) => ({ ...previous, page: pagination?.page ?? previous.page }))

  const clearFilters = () => {
    setSearchName('')
    setQuery({ ...firstPage })
  }

  const openForm = (house?: House) => {
    setName(house?.name ?? '')
    setAddress(house?.address ?? '')
    setLatitude(house?.latitude?.toString() ?? '')
    setLongitude(house?.longitude?.toString() ?? '')
    setEditingId(house?.id ?? null)
    setFieldErrors({})
    setFormError(null)
    setShowForm(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setFormError(null)

    const errors: FieldErrors = {}
    const payload: HouseInput = {
      name: name.trim(),
      address: address.trim(),
    }
    if (!payload.name) errors.name = ['Vui lòng nhập tên khu trọ']
    if (!payload.address) errors.address = ['Vui lòng nhập địa chỉ']

    if (latitudeInput.current?.validity.badInput) {
      errors.latitude = ['Vĩ độ phải là số']
    } else if (latitude.trim() !== '') {
      const lat = Number(latitude)
      if (Number.isNaN(lat) || lat < -90 || lat > 90) {
        errors.latitude = ['Vĩ độ phải nằm trong khoảng -90 đến 90']
      } else {
        payload.latitude = lat
      }
    }

    if (longitudeInput.current?.validity.badInput) {
      errors.longitude = ['Kinh độ phải là số']
    } else if (longitude.trim() !== '') {
      const lng = Number(longitude)
      if (Number.isNaN(lng) || lng < -180 || lng > 180) {
        errors.longitude = ['Kinh độ phải nằm trong khoảng -180 đến 180']
      } else {
        payload.longitude = lng
      }
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      if (editingId === null) {
        await axios.post(HOUSES_URL, payload)
        clearFilters()
      } else {
        await axios.put(`${HOUSES_URL}/${editingId}`, {
          ...payload,
          latitude: payload.latitude ?? null,
          longitude: payload.longitude ?? null,
        })
        refreshList()
      }
      setShowForm(false)
    } catch (error) {
      const apiError = axios.isAxiosError<{ error?: { details?: FieldErrors } }>(error) ? error.response : undefined
      const details = editingId !== null && apiError?.status === 400 ? apiError.data.error?.details : undefined
      if (details && Object.keys(details).length) {
        setFieldErrors(details)
      } else {
        setFormError(apiError?.status === 404
          ? 'Không tìm thấy khu trọ. Vui lòng tải lại danh sách.'
          : 'Không thể lưu khu trọ. Vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const deactivate = async (id: number) => {
    if (deactivating) return
    setDeactivating(true)
    setDeactivationError(null)

    const refreshAfterDeactivation = () => {
      setConfirmationId(null)
      refreshList()
    }

    try {
      await axios.patch(`${HOUSES_URL}/${id}/deactivate`)
      refreshAfterDeactivation()
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined
      if (status === 409) {
        refreshAfterDeactivation()
      } else {
        setDeactivationError(status === 404
          ? 'Không tìm thấy khu trọ. Vui lòng tải lại danh sách.'
          : 'Không thể ngưng hoạt động. Vui lòng thử lại.')
      }
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <Layout role="landlord">
      <section className="section">
        <div className="page-container">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold">Quản lý khu trọ</h1>
              <p className="text-gray-600 text-sm">Thêm và quản lý các cơ sở nhà trọ của bạn</p>
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => navigate('/dashboard')}>
                ← Dashboard
              </Button>
              <Button
                disabled={loading || controlsLocked}
                onClick={() => {
                  if (showForm && editingId === null) setShowForm(false)
                  else openForm()
                }}
              >
                {showForm && editingId === null ? 'Đóng form' : '+ Thêm khu trọ'}
              </Button>
            </div>
          </div>

          {showForm && (
            <Card className="mb-6">
              <h2 className="text-lg font-semibold mb-4">{editingId === null ? 'Thêm khu trọ mới' : 'Sửa thông tin khu trọ'}</h2>
              {formError && <ErrorMessage message={formError} />}
              <form noValidate onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="house-name" className="block text-sm font-medium mb-1">Tên khu trọ *</label>
                  <input
                    id="house-name"
                    ref={nameInput}
                    aria-invalid={!!fieldErrors.name}
                    aria-describedby={fieldErrors.name && 'house-name-error'}
                    type="text"
                    maxLength={255}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Nhà trọ Bình An"
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  />
                  {fieldErrors.name && <p id="house-name-error" className="text-sm text-red-700" role="alert">{fieldErrors.name[0]}</p>}
                </div>
                <div>
                  <label htmlFor="house-address" className="block text-sm font-medium mb-1">Địa chỉ *</label>
                  <input
                    id="house-address"
                    aria-invalid={!!fieldErrors.address}
                    aria-describedby={fieldErrors.address && 'house-address-error'}
                    type="text"
                    maxLength={500}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="VD: 123 Nguyễn Văn Linh, Quận 7, TP.HCM"
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  />
                  {fieldErrors.address && <p id="house-address-error" className="text-sm text-red-700" role="alert">{fieldErrors.address[0]}</p>}
                </div>
                <div>
                  <label htmlFor="house-latitude" className="block text-sm font-medium mb-1">Vĩ độ (Latitude)</label>
                  <input
                    id="house-latitude"
                    ref={latitudeInput}
                    aria-invalid={!!fieldErrors.latitude}
                    aria-describedby={fieldErrors.latitude && 'house-latitude-error'}
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="VD: 10.7285"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                  {fieldErrors.latitude && <p id="house-latitude-error" className="text-sm text-red-700" role="alert">{fieldErrors.latitude[0]}</p>}
                </div>
                <div>
                  <label htmlFor="house-longitude" className="block text-sm font-medium mb-1">Kinh độ (Longitude)</label>
                  <input
                    id="house-longitude"
                    ref={longitudeInput}
                    aria-invalid={!!fieldErrors.longitude}
                    aria-describedby={fieldErrors.longitude && 'house-longitude-error'}
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="VD: 106.7192"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                  {fieldErrors.longitude && <p id="house-longitude-error" className="text-sm text-red-700" role="alert">{fieldErrors.longitude[0]}</p>}
                </div>
                <div className="md:col-span-2 flex justify-end gap-3 mt-2">
                  <Button type="button" variant="secondary" disabled={submitting} onClick={() => setShowForm(false)}>
                    Hủy
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Đang lưu...' : editingId === null ? 'Lưu khu trọ' : 'Lưu thay đổi'}
                  </Button>
                </div>
              </form>
            </Card>
          )}

          <form
            role="search"
            aria-label="Tìm khu trọ của bạn"
            className="mb-5 flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              setQuery({ ...query, name: searchName.trim(), page: 1 })
            }}
          >
            <label className="min-w-[12rem] flex-1 text-sm font-medium">
              Tìm theo tên khu trọ
              <input
                type="search"
                value={searchName}
                maxLength={255}
                disabled={controlsLocked}
                onChange={(event) => setSearchName(event.target.value)}
                className="mt-1 block w-full rounded-lg border px-3 py-2"
              />
            </label>
            <label className="text-sm font-medium">
              Trạng thái
              <select
                value={query.status}
                disabled={controlsLocked}
                onChange={(event) => setQuery({
                  name: searchName.trim(),
                  status: event.target.value as HouseStatusFilter,
                  page: 1,
                })}
                className="mt-1 block rounded-lg border bg-white px-3 py-2"
              >
                <option value="">Tất cả</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="INACTIVE">Đã ngưng hoạt động</option>
              </select>
            </label>
            <Button type="submit" disabled={controlsLocked}>Tìm kiếm</Button>
            {(hasFilters || searchName) && (
              <Button type="button" variant="secondary" disabled={controlsLocked} onClick={clearFilters}>
                Xóa bộ lọc
              </Button>
            )}
          </form>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" role="status" aria-label="Đang tải khu trọ">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="space-y-3">
                  <Skeleton height={22} width="65%" />
                  <Skeleton height={16} width="90%" />
                  <Skeleton height={34} width="100%" />
                </Card>
              ))}
            </div>
          ) : listError ? (
            <div className="space-y-3">
              <ErrorMessage message="Không thể tải danh sách khu trọ." />
              <Button variant="secondary" onClick={() => setQuery({ ...query })}>Thử lại</Button>
            </div>
          ) : !list?.houses.length ? (
            <EmptyState
              title={hasFilters ? 'Không tìm thấy khu trọ phù hợp' : 'Chưa có khu trọ nào'}
              description={hasFilters
                ? 'Thử đổi tên tìm kiếm hoặc trạng thái.'
                : "Nhấn '+ Thêm khu trọ' để tạo cơ sở đầu tiên của bạn."}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {list.houses.map((h) => (
                <Card key={h.id} hover>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-bold text-lg text-slate-900">{h.name}</h3>
                    <Badge
                      label={h.status === 'INACTIVE' ? 'Đã ngưng hoạt động' : h.status === 'ACTIVE' ? 'Đang hoạt động' : h.status}
                      variant={h.status === 'ACTIVE' ? 'success' : 'neutral'}
                    />
                  </div>
                  <p className="text-sm text-slate-600 mb-2 flex items-start gap-1.5">
                    <MapPinIcon className="w-4 h-4 text-cyan-700 mt-0.5 flex-shrink-0" />
                    <span>{h.address}</span>
                  </p>
                  {h.latitude !== undefined && h.longitude !== undefined && (
                    <p className="text-xs text-gray-500">
                      Tọa độ: {h.latitude}, {h.longitude}
                    </p>
                  )}
                  {bankAccountHouseId === h.id ? (
                    <HouseBankAccountForm houseId={h.id} houseName={h.name} onClose={() => setBankAccountHouseId(null)} />
                  ) : confirmationId === h.id ? (
                    <div className="mt-3 border-t pt-3" role="group" aria-label={`Xác nhận ngưng hoạt động ${h.name}`}>
                      <p className="text-sm">Ẩn khu trọ khỏi tìm kiếm. Hợp đồng và hóa đơn vẫn được giữ.</p>
                      {deactivationError && <ErrorMessage message={deactivationError} />}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button variant="secondary" disabled={deactivating} onClick={() => setConfirmationId(null)}>
                          Hủy
                        </Button>
                        <Button variant="danger" loading={deactivating} onClick={() => void deactivate(h.id)}>
                          Xác nhận ngưng hoạt động
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        disabled={controlsLocked}
                        aria-label={`Sửa khu trọ ${h.name}`}
                        onClick={() => openForm(h)}
                      >
                        Sửa
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={showForm || controlsLocked}
                        aria-label={'Tài khoản ngân hàng của ' + h.name}
                        onClick={() => setBankAccountHouseId(h.id)}
                      >
                        Tài khoản ngân hàng
                      </Button>
                      {!controlsLocked && !showForm && (
                        <>
                          <Link className="btn-secondary" to={'/houses/' + h.id + '/rooms'}>Quản lý phòng</Link>
                          <Link className="btn-secondary" to={'/houses/' + h.id + '/electric'}>Giá điện</Link>
                          <Link className="btn-secondary" to={'/houses/' + h.id + '/water'}>Giá nước</Link>
                          <Link className="btn-secondary" to={'/houses/' + h.id + '/service-fees'}>Phí dịch vụ</Link>
                          <Link className="btn-secondary" to={'/houses/' + h.id + '/staff'}>Phân quyền</Link>
                        </>
                      )}
                      {h.status === 'ACTIVE' && (
                        <Button
                          variant="secondary"
                          disabled={showForm || controlsLocked}
                          aria-label={`Ngưng hoạt động khu trọ ${h.name}`}
                          onClick={() => {
                            setDeactivationError(null)
                            setConfirmationId(h.id)
                          }}
                        >
                          Ngưng hoạt động
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
          {!loading && !listError && pagination && pagination.totalCount > 0 && (
            <nav aria-label="Phân trang khu trọ" className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-600" aria-live="polite">
                Trang {pagination.page} / {pagination.totalPages} · {pagination.totalCount} khu trọ
              </p>
              {pagination.totalPages > 1 && (
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    disabled={controlsLocked || pagination.page <= 1}
                    onClick={() => setQuery({ ...query, page: pagination.page - 1 })}
                  >
                    Trang trước
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={controlsLocked || pagination.page >= pagination.totalPages}
                    onClick={() => setQuery({ ...query, page: pagination.page + 1 })}
                  >
                    Trang sau
                  </Button>
                </div>
              )}
            </nav>
          )}
        </div>
      </section>
    </Layout>
  )
}
