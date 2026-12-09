import { useEffect, useState, FormEvent } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import Spinner from '../components/Spinner'
import EmptyState from '../components/EmptyState'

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

interface HouseInput {
  name: string
  address: string
  latitude?: number
  longitude?: number
}

export default function HousesPage() {
  const navigate = useNavigate()
  const [houses, setHouses] = useState<House[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [listError, setListError] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: House[] }>(HOUSES_URL, { signal: controller.signal })
      .then(({ data }) => setHouses(data.data))
      .catch(() => {
        if (!controller.signal.aborted) setListError(true)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setFormError(null)

    if (!name.trim() || !address.trim()) {
      setFormError('Vui lòng nhập đầy đủ tên khu trọ và địa chỉ')
      return
    }

    const payload: HouseInput = {
      name: name.trim(),
      address: address.trim(),
    }

    if (latitude.trim() !== '') {
      const lat = Number(latitude)
      if (Number.isNaN(lat) || lat < -90 || lat > 90) {
        setFormError('Vĩ độ phải nằm trong khoảng -90 đến 90')
        return
      }
      payload.latitude = lat
    }

    if (longitude.trim() !== '') {
      const lng = Number(longitude)
      if (Number.isNaN(lng) || lng < -180 || lng > 180) {
        setFormError('Kinh độ phải nằm trong khoảng -180 đến 180')
        return
      }
      payload.longitude = lng
    }

    setSubmitting(true)
    try {
      const { data } = await axios.post<{ data: House }>(HOUSES_URL, payload)
      setHouses((prev) => [data.data, ...prev])
      setName('')
      setAddress('')
      setLatitude('')
      setLongitude('')
      setShowForm(false)
    } catch {
      setFormError('Không thể lưu khu trọ. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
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
                disabled={loading || submitting}
                onClick={() => {
                  setFormError(null)
                  setShowForm((open) => !open)
                }}
              >
                {showForm ? 'Đóng form' : '+ Thêm khu trọ'}
              </Button>
            </div>
          </div>

          {listError && <ErrorMessage message="Không thể tải danh sách khu trọ." />}

          {showForm && (
            <Card className="mb-6">
              <h2 className="text-lg font-semibold mb-4">Thêm khu trọ mới</h2>
              {formError && <ErrorMessage message={formError} />}
              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="house-name" className="block text-sm font-medium mb-1">Tên khu trọ *</label>
                  <input
                    id="house-name"
                    type="text"
                    maxLength={255}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Nhà trọ Bình An"
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="house-address" className="block text-sm font-medium mb-1">Địa chỉ *</label>
                  <input
                    id="house-address"
                    type="text"
                    maxLength={500}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="VD: 123 Nguyễn Văn Linh, Quận 7, TP.HCM"
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="house-latitude" className="block text-sm font-medium mb-1">Vĩ độ (Latitude)</label>
                  <input
                    id="house-latitude"
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="VD: 10.7285"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="house-longitude" className="block text-sm font-medium mb-1">Kinh độ (Longitude)</label>
                  <input
                    id="house-longitude"
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="VD: 106.7192"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div className="md:col-span-2 flex justify-end gap-3 mt-2">
                  <Button type="button" variant="secondary" disabled={submitting} onClick={() => setShowForm(false)}>
                    Hủy
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Đang lưu...' : 'Lưu khu trọ'}
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          ) : houses.length === 0 ? (
            !listError && <EmptyState
              title="Chưa có khu trọ nào"
              description="Nhấn '+ Thêm khu trọ' để tạo cơ sở đầu tiên của bạn."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {houses.map((h) => (
                <Card key={h.id}>
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-lg">{h.name}</h3>
                    <span className="badge-success text-xs">{h.status}</span>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">📍 {h.address}</p>
                  {h.latitude !== undefined && h.longitude !== undefined && (
                    <p className="text-xs text-gray-500">
                      Tọa độ: {h.latitude}, {h.longitude}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </Layout>
  )
}
