import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import Button from '../components/Button'
import Card from '../components/Card'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'

const metrics = [
  ['total', 'Tổng số phòng'],
  ['available', 'Trống'],
  ['occupied', 'Đang thuê'],
  ['maintenance', 'Bảo trì'],
  ['other', 'Khác'],
] as const
type Counts = Record<typeof metrics[number][0], number>
type Overview = {
  totals: Counts
  houses: { id: number; name: string; status: string; rooms: Counts }[]
}
const houseStatuses: Record<string, string> = { ACTIVE: 'Đang hoạt động', INACTIVE: 'Đã ngưng hoạt động' }

export default function HouseOverviewPage() {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const refresh = () => setAttempt((previous) => previous + 1)

  useEffect(() => {
    const controller = new AbortController()
    setError(false)
    setLoading(true)
    void axios.get<{ data: Overview }>('/api/v1/houses/overview', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setOverview(data.data) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [attempt])

  const visibleMetrics = metrics.filter(([key]) => key !== 'other' || Boolean(overview?.totals.other))
  return (
    <Layout role="landlord">
      <section className="section">
        <div className="page-container space-y-4">
          <Link className="text-primary-700" to="/dashboard">← Bảng điều khiển</Link>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">Tổng quan khu trọ</h1>
            <Button variant="secondary" disabled={loading} onClick={refresh}>Cập nhật số liệu</Button>
          </div>
          {loading ? <p role="status">Đang tải tổng quan…</p>
            : error ? <ErrorMessage message="Không thể tải tổng quan khu trọ." onRetry={refresh} />
              : overview && (
                <>
                  <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {visibleMetrics.map(([key, label]) => (
                      <Card key={key}>
                        <dt className="text-gray-600">{label}</dt>
                        <dd className="text-2xl font-semibold">{overview.totals[key]}</dd>
                      </Card>
                    ))}
                  </dl>
                  <Card className="overflow-x-auto">
                    <h2 className="mb-3 font-semibold">Theo khu trọ</h2>
                    {overview.houses.length ? (
                      <table className="w-full text-left">
                        <thead><tr><th>Khu trọ</th><th>Trạng thái</th>{visibleMetrics.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
                        <tbody>
                          {overview.houses.map((house) => (
                            <tr key={house.id} className="border-t">
                              <th scope="row" className="py-2">{house.name}</th>
                              <td>{houseStatuses[house.status] ?? house.status}</td>
                              {visibleMetrics.map(([key]) => <td key={key}>{house.rooms[key]}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : <p>Bạn chưa có khu trọ nào. <Link className="text-primary-700" to="/houses">Quản lý khu trọ</Link></p>}
                  </Card>
                </>
              )}
        </div>
      </section>
    </Layout>
  )
}
