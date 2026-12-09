import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import Button from '../components/Button'
import Card from '../components/Card'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'

interface StaffMember { id: number; fullName: string; email: string }
interface StaffList { houseName: string; staff: StaffMember[] }

export default function HouseStaffPage() {
  const { id } = useParams()
  const url = '/api/v1/houses/' + id + '/staff'
  const [data, setData] = useState<StaffList | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [confirm, setConfirm] = useState<number | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoadError(false)
    void axios.get<{ data: StaffList }>(url, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setData(data.data) })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true) })
    return () => controller.abort()
  }, [attempt, url])

  const grant = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const { data } = await axios.post<{ data: StaffMember }>(url, { email: email.trim() })
      setData((previous) => previous && { ...previous, staff: [...previous.staff, data.data] })
      setEmail('')
    } catch (cause) {
      const status = axios.isAxiosError(cause) ? cause.response?.status : undefined
      setError(status === 422 ? 'Email phải thuộc tài khoản cộng tác viên đang hoạt động.'
        : status === 409 ? 'Cộng tác viên này đã được phân quyền.'
          : 'Không thể phân quyền. Kiểm tra email hoặc thử lại.')
    } finally {
      setPending(false)
    }
  }

  const revoke = async (userId: number) => {
    setPending(true)
    setError('')
    try {
      await axios.delete(url + '/' + userId)
      setData((previous) => previous && { ...previous, staff: previous.staff.filter((user) => user.id !== userId) })
      setConfirm(null)
    } catch {
      setError('Không thể thu hồi quyền. Vui lòng thử lại.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Layout role="landlord">
      <section className="section">
        <div className="page-container max-w-3xl space-y-4">
          <Link to="/houses" className="text-primary-700">← Quản lý khu trọ</Link>
          <h1 className="text-2xl font-bold">Phân quyền cộng tác viên{data && ' · ' + data.houseName}</h1>
          {loadError ? <ErrorMessage message="Không thể tải danh sách cộng tác viên." onRetry={() => setAttempt(attempt + 1)} />
            : !data ? <p role="status">Đang tải danh sách cộng tác viên…</p> : (
              <>
                <Card>
                  <p className="text-sm">Cộng tác viên được xem nguồn phòng của khu trọ được giao.</p>
                  <form onSubmit={grant} className="mt-3 flex flex-wrap items-end gap-2">
                    <label className="flex-1">
                      Email cộng tác viên
                      <input className="mt-1 block w-full rounded border px-3 py-2" type="email" required
                        maxLength={255} disabled={pending || confirm !== null}
                        value={email} onChange={(event) => setEmail(event.target.value)} />
                    </label>
                    <Button type="submit" disabled={pending || confirm !== null}>Phân quyền</Button>
                  </form>
                  {error && <p className="mt-2 text-danger-700" role="alert">{error}</p>}
                </Card>
                <Card>
                  <h2 className="font-semibold">Đã phân quyền</h2>
                  {data.staff.length ? (
                    <ul className="divide-y">
                      {data.staff.map((user) => (
                        <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <div><strong>{user.fullName}</strong><p className="text-sm">{user.email}</p></div>
                          {confirm === user.id ? (
                            <div className="flex flex-wrap gap-2">
                              <Button variant="secondary" disabled={pending} onClick={() => setConfirm(null)}>Hủy</Button>
                              <Button variant="danger" loading={pending} onClick={() => void revoke(user.id)}>Xác nhận thu hồi</Button>
                            </div>
                          ) : (
                            <Button variant="secondary" disabled={pending || confirm !== null} onClick={() => {
                              setError('')
                              setConfirm(user.id)
                            }}>Thu hồi</Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : <p>Chưa phân quyền cộng tác viên.</p>}
                </Card>
              </>
            )}
        </div>
      </section>
    </Layout>
  )
}
