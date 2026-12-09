import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import Card from '../components/Card'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'

type AssignedHouse = {
  houseId: number
  name: string
  address: string
  rooms: { id: number; roomNumber: string; status: string }[]
}

const statuses: Record<string, string> = { AVAILABLE: 'Trống', OCCUPIED: 'Đang thuê', MAINTENANCE: 'Bảo trì' }

export default function AssignedRoomsPage() {
  const [houses, setHouses] = useState<AssignedHouse[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setHouses(null)
    setError(false)
    void axios.get<{ data: AssignedHouse[] }>('/api/v1/collaborator/houses', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setHouses(data.data) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
    const onReturn = () => {
      if (document.visibilityState === 'visible') setAttempt((previous) => previous + 1)
    }
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [attempt])

  return (
    <Layout role="collaborator">
      <section className="section">
        <div className="page-container space-y-4">
          <Link to="/dashboard" className="text-primary-700">← Bảng điều khiển</Link>
          <h1 className="text-2xl font-bold">Nguồn phòng được giao</h1>
          {error ? <ErrorMessage message="Không thể tải nguồn phòng." onRetry={() => setAttempt(attempt + 1)} />
            : !houses ? <p role="status">Đang tải nguồn phòng…</p>
              : houses.length === 0 ? <p>Bạn chưa được phân quyền khu trọ nào đang hoạt động.</p>
                : houses.map((house) => (
                  <Card key={house.houseId}>
                    <h2 className="font-semibold">{house.name}</h2>
                    <p>{house.address}</p>
                    {house.rooms.length ? (
                      <ul className="mt-3">
                        {house.rooms.map((room) => <li key={room.id}>Phòng {room.roomNumber} · {statuses[room.status] ?? room.status}</li>)}
                      </ul>
                    ) : <p className="mt-3">Khu trọ chưa có phòng hiển thị.</p>}
                  </Card>
                ))}
        </div>
      </section>
    </Layout>
  )
}
