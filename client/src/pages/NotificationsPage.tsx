import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import { fetchNotificationsApi, markNotificationReadApi, NotificationItem } from '../services/opsApi'

// Only same-origin, in-app paths are rendered as links (guards against open-redirect style payloads)
function safeInternalPath(url: string | null): string | null {
  if (!url) return null
  return /^\/(?![/\\])[^\s\\]*$/.test(url) ? url : null
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetchNotificationsApi()
      setItems(res.items)
      setUnread(res.unread)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải thông báo')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function markRead(id: number) {
    try {
      await markNotificationReadApi(id)
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể đánh dấu đã đọc')
    }
  }

  return (
    <Layout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Thông báo</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Chưa đọc: <strong>{unread}</strong>
          </p>
        </div>
        {error && <ErrorMessage message={error} />}
        {loading ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : items.length === 0 ? (
          <Card>
            <EmptyState title="Chưa có thông báo" description="Thông báo xử lý bài đăng và tiến độ bảo trì sẽ hiển thị tại đây." />
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <Card key={n.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900">{n.title}</p>
                      {!n.readAt && <Badge label="Mới" variant="info" />}
                    </div>
                    <p className="text-sm text-slate-700">{n.body}</p>
                    <p className="text-xs text-slate-500">{new Date(n.createdAt).toLocaleString('vi-VN')}</p>
                    {safeInternalPath(n.linkUrl) && (
                      <Link to={safeInternalPath(n.linkUrl)!} className="inline-block text-xs font-semibold text-cyan-700 hover:underline">
                        Xem hướng dẫn / chi tiết
                      </Link>
                    )}
                  </div>
                  {!n.readAt && (
                    <Button size="sm" variant="secondary" onClick={() => void markRead(n.id)}>
                      Đã đọc
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}
