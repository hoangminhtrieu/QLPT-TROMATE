import { useEffect, useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import Spinner from '../components/Spinner'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../services/authContext'

interface House {
  id: number
  name: string
  address: string
  latitude?: number
  longitude?: number
  status: string
  createdAt: string
}

const API_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000/api'

export default function HousesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [houses, setHouses] = useState<House[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')

  const getToken = () => localStorage.getItem('accessToken') || localStorage.getItem('token')

  const fetchHouses = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/houses`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || 'Không thể tải danh sách khu trọ')
      }
      setHouses(json.data || [])
    } catch (err: any) {
      setError(err.message || 'Lỗi kết nối máy chủ')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHouses()
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!name.trim() || !address.trim()) {
      setError('Vui lòng nhập đầy đủ tên khu trọ và địa chỉ')
      return
    }

    const payload: Record<string, any> = {
      name: name.trim(),
      address: address.trim(),
    }

    if (latitude.trim() !== '') {
      const lat = Number(latitude)
      if (Number.isNaN(lat) || lat < -90 || lat > 90) {
        setError('Vĩ độ (latitude) phải nằm trong khoảng -90 đến 90')
        return
      }
      payload.latitude = lat
    }

    if (longitude.trim() !== '') {
      const lng = Number(longitude)
      if (Number.isNaN(lng) || lng < -180 || lng > 180) {
        setError('Kinh độ (longitude) phải nằm trong khoảng -180 đến 180')
        return
      }
      payload.longitude = lng
    }

    setSubmitting(true)
    try {
      const res = await fetch(`${API_URL}/houses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || json.message || 'Không thể tạo khu trọ')
      }
      setHouses((prev) => [json.data, ...prev])
      setName('')
      setAddress('')
      setLatitude('')
      setLongitude('')
      setShowForm(false)
    } catch (err: any) {
      setError(err.message || 'Lỗi khi tạo khu trọ')
    } finally {
      setSubmitting(false)
    }
  }

  const role = user?.roles?.[0]?.toLowerCase() || 'landlord'

  return (
    <Layout role={role as any}>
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
              <Button onClick={() => setShowForm((v) => !v)}>
                {showForm ? 'Đóng form' : '+ Thêm khu trọ'}
              </Button>
            </div>
          </div>

          {error && <ErrorMessage message={error} />}

          {showForm && (
            <Card className="mb-6">
              <h2 className="text-lg font-semibold mb-4">Thêm khu trọ mới</h2>
              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Tên khu trọ *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Nhà trọ Bình An"
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Địa chỉ *</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="VD: 123 Nguyễn Văn Linh, Quận 7, TP.HCM"
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Vĩ độ (Latitude)</label>
                  <input
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="VD: 10.7285"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Kinh độ (Longitude)</label>
                  <input
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="VD: 106.7192"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div className="md:col-span-2 flex justify-end gap-3 mt-2">
                  <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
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
            <EmptyState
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
