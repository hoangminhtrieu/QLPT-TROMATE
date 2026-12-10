import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'
import Skeleton from '../components/Skeleton'

const metrics = [
  ['total', 'Tổng số phòng', 'text-[#0F2942]'],
  ['available', 'Còn trống', 'text-emerald-700'],
  ['occupied', 'Đang thuê', 'text-cyan-700'],
  ['maintenance', 'Bảo trì', 'text-amber-700'],
  ['other', 'Khác', 'text-slate-600'],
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
    <Layout
      role="landlord"
      breadcrumbs={[{ label: 'Bảng điều khiển', to: '/dashboard' }, { label: 'Tổng quan phòng' }]}
    >
      <section className="py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Tổng quan khu trọ & phòng</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Phân bổ tình trạng phòng trống, đang thuê và bảo trì theo từng cơ sở.
              </p>
            </div>
            <Button variant="secondary" disabled={loading} onClick={refresh}>Cập nhật số liệu</Button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4" role="status" aria-label="Đang tải tổng quan">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i} className="!p-5 space-y-2">
                  <Skeleton height={14} width="50%" />
                  <Skeleton height={30} width="40%" />
                </Card>
              ))}
            </div>
          ) : error ? (
            <ErrorMessage message="Không thể tải tổng quan khu trọ." onRetry={refresh} />
          ) : overview && (
            <>
              <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {visibleMetrics.map(([key, label, color]) => (
                  <Card key={key} className="!p-5">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</dt>
                    <dd className={`text-3xl font-bold mt-1 ${color}`}>{overview.totals[key]}</dd>
                  </Card>
                ))}
              </dl>

              {overview.houses.length ? (
                <div className="tm-table-wrap">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">Chi tiết theo khu trọ</h2>
                    <Badge label={`${overview.houses.length} cơ sở`} variant="info" />
                  </div>
                  <table className="tm-table">
                    <thead>
                      <tr>
                        <th>Khu trọ</th>
                        <th>Trạng thái</th>
                        {visibleMetrics.map(([key, label]) => <th key={key}>{label}</th>)}
                        <th className="text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.houses.map((house) => (
                        <tr key={house.id}>
                          <th scope="row" className="font-semibold text-slate-900">{house.name}</th>
                          <td>
                            <Badge
                              label={houseStatuses[house.status] ?? house.status}
                              variant={house.status === 'ACTIVE' ? 'success' : 'neutral'}
                            />
                          </td>
                          {visibleMetrics.map(([key]) => (
                            <td key={key} className="font-medium">{house.rooms[key]}</td>
                          ))}
                          <td className="text-right">
                            <Link
                              to={`/houses/${house.id}/rooms`}
                              className="text-xs font-semibold text-cyan-700 hover:text-cyan-800 hover:underline"
                            >
                              Quản lý phòng →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="Bạn chưa có khu trọ nào"
                  description="Tạo khu trọ đầu tiên để bắt đầu quản lý danh sách phòng."
                  action={<Link className="btn-primary" to="/houses">Đi tới Quản lý khu trọ</Link>}
                />
              )}
            </>
          )}
        </div>
      </section>
    </Layout>
  )
}
