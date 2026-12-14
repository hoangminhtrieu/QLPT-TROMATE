import { useCallback, useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Badge from '../components/Badge'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import { AuditLogItem, fetchAdminAuditLogsApi } from '../services/accountCenterApi'

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([])
  const [total, setTotal] = useState(0)
  const [actionFilter, setActionFilter] = useState('')
  const [resourceFilter, setResourceFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadLogs = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchAdminAuditLogsApi({
        action: actionFilter || undefined,
        resource: resourceFilter || undefined,
        limit: 50,
      })
      setLogs(res.logs)
      setTotal(res.total)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải nhật ký Audit hệ thống')
    } finally {
      setLoading(false)
    }
  }, [actionFilter, resourceFilter])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Nhật ký Audit hệ thống' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Nhật ký Audit thay đổi nhạy cảm
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Theo dõi toàn bộ lịch sử gán quyền, đổi mật khẩu, khóa tài khoản, kiểm duyệt bài đăng và đối soát thanh toán (US-020).
          </p>
        </div>

        {error && <ErrorMessage message={error} />}

        <Card className="!p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-bold text-slate-700">
              Tổng số bản ghi khớp: {total}
            </span>

            <div className="flex flex-wrap gap-2.5">
              <select
                aria-label="Lọc theo hành động"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
              >
                <option value="">Mọi hành động</option>
                <option value="ROLE_ASSIGNED">ROLE_ASSIGNED (Gán vai trò)</option>
                <option value="USER_STATUS_CHANGED">USER_STATUS_CHANGED (Trạng thái TK)</option>
                <option value="PASSWORD_CHANGED">PASSWORD_CHANGED (Đổi mật khẩu)</option>
                <option value="CTV_PARTNERSHIP_INVITED">CTV_PARTNERSHIP_INVITED (Mời CTV)</option>
              </select>

              <select
                aria-label="Lọc theo tài nguyên"
                value={resourceFilter}
                onChange={(e) => setResourceFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
              >
                <option value="">Mọi tài nguyên</option>
                <option value="user">user</option>
                <option value="post">post</option>
                <option value="house_collaborator">house_collaborator</option>
                <option value="invoice">invoice</option>
                <option value="payment">payment</option>
              </select>
            </div>
          </div>
        </Card>

        {loading ? (
          <div className="space-y-3">
            <Skeleton height={72} width="100%" />
            <Skeleton height={72} width="100%" />
          </div>
        ) : logs.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có bản ghi Audit nào khớp bộ lọc"
              description="Các sự kiện phân quyền, bảo mật và kiểm duyệt sẽ tự động lưu vết bất biến tại đây."
            />
          </Card>
        ) : (
          <Card className="!p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-3 px-4 font-semibold">Thời gian</th>
                    <th className="py-3 px-4 font-semibold">Hành động</th>
                    <th className="py-3 px-4 font-semibold">Tài nguyên</th>
                    <th className="py-3 px-4 font-semibold">Người thực hiện</th>
                    <th className="py-3 px-4 font-semibold">Chi tiết thay đổi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-3 px-4">
                        <Badge label={log.action} variant="cyan" />
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">
                        {log.resource}
                        {log.resourceId ? ` #${log.resourceId}` : ''}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {log.user ? `${log.user.fullName} (${log.user.email})` : `User #${log.userId ?? 'System'}`}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600 max-w-md truncate">
                        {typeof log.changes === 'string'
                          ? log.changes
                          : JSON.stringify(log.changes ?? {})}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </Layout>
  )
}
