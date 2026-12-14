import { FormEvent, useCallback, useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import ErrorMessage from '../components/ErrorMessage'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import { SearchIcon } from '../components/Icons'
import { useAuth } from '../services/authContext'
import {
  AccountRole,
  AdminUserItem,
  fetchAdminUsersApi,
  ROLE_META,
  updateAdminUserRolesApi,
  updateAdminUserStatusApi,
} from '../services/accountCenterApi'

const ASSIGNABLE_ROLES: AccountRole[] = ['LANDLORD', 'TENANT', 'SEEKER', 'COLLABORATOR', 'ADMIN']

export default function AdminUsersPage() {
  const { user: currentUser, refreshUser } = useAuth()
  const [users, setUsers] = useState<AdminUserItem[]>([])
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Role edit modal
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null)
  const [draftRoles, setDraftRoles] = useState<string[]>([])
  const [savingRoles, setSavingRoles] = useState(false)
  const [actingStatusId, setActingStatusId] = useState<number | null>(null)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchAdminUsersApi({
        q: q.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        limit: 50,
      })
      setUsers(res.users)
      setTotal(res.total)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách người dùng hệ thống')
    } finally {
      setLoading(false)
    }
  }, [q, roleFilter, statusFilter])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  function openRolesModal(target: AdminUserItem) {
    setEditingUser(target)
    const normalized = target.roles.map((r) => (r === 'CTV' ? 'COLLABORATOR' : r))
    setDraftRoles(Array.from(new Set(normalized)))
    setError(null)
  }

  function toggleDraftRole(role: string) {
    setDraftRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    )
  }

  async function handleSaveRoles(e: FormEvent) {
    e.preventDefault()
    if (!editingUser) return
    if (draftRoles.length === 0) {
      setError('Mỗi tài khoản phải có ít nhất 1 vai trò.')
      return
    }
    setSavingRoles(true)
    setError(null)
    setNotice(null)
    try {
      await updateAdminUserRolesApi(editingUser.id, draftRoles)
      if (currentUser && editingUser.id === currentUser.id) {
        await refreshUser()
      }
      setNotice(`Đã cập nhật vai trò cho tài khoản ${editingUser.email} và ghi nhật ký Audit (US-015).`)
      setEditingUser(null)
      await loadUsers()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Cập nhật vai trò thất bại')
    } finally {
      setSavingRoles(false)
    }
  }

  async function handleToggleStatus(target: AdminUserItem) {
    const nextStatus = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    setActingStatusId(target.id)
    setError(null)
    setNotice(null)
    try {
      await updateAdminUserStatusApi(target.id, nextStatus)
      setNotice(
        `Đã chuyển trạng thái tài khoản ${target.email} sang ${nextStatus}.`
      )
      await loadUsers()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể đổi trạng thái tài khoản')
    } finally {
      setActingStatusId(null)
    }
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Người dùng & Phân quyền đa vai trò' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Quản lý người dùng & Phân quyền đa vai trò
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gán tổ hợp nhiều vai trò cho một tài khoản (VD: Chủ trọ kiêm Khách thuê hoặc Cộng tác viên — US-015) và kiểm soát trạng thái truy cập.
          </p>
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800"
          >
            {notice}
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <Card className="!p-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2 relative">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
                aria-label="Tìm kiếm tài khoản người dùng"
                className="input-field pl-9"
              />
            </div>

            <select
              aria-label="Lọc theo vai trò"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="input-field"
            >
              <option value="">Mọi vai trò ({total})</option>
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_META[r].shortLabel} ({r})
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc trạng thái tài khoản"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
            >
              <option value="">Mọi trạng thái</option>
              <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
              <option value="SUSPENDED">Tạm khóa (SUSPENDED)</option>
            </select>
          </div>
        </Card>

        {/* Users Table */}
        <Card className="!p-0 overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton height={48} width="100%" />
              <Skeleton height={48} width="100%" />
              <Skeleton height={48} width="100%" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-3 px-4 font-semibold">Tài khoản</th>
                    <th className="py-3 px-4 font-semibold">Vai trò đã cấp</th>
                    <th className="py-3 px-4 font-semibold">Trạng thái</th>
                    <th className="py-3 px-4 font-semibold">Ngày tạo</th>
                    <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">
                          {u.fullName} <span className="text-xs font-normal text-slate-400">#{u.id}</span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {u.email}
                          {u.phone ? ` · ${u.phone}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {u.roles.map((r) => {
                            const key = (r === 'CTV' ? 'COLLABORATOR' : r) as AccountRole
                            return (
                              <Badge
                                key={r}
                                label={ROLE_META[key]?.shortLabel || r}
                                variant={ROLE_META[key]?.badgeVariant || 'neutral'}
                              />
                            )
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          label={u.status}
                          variant={u.status === 'ACTIVE' ? 'success' : 'error'}
                        />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {new Date(u.createdAt).toLocaleDateString('vi-VN')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <Button size="sm" variant="secondary" onClick={() => openRolesModal(u)}>
                            Phân quyền
                          </Button>
                          {currentUser?.id !== u.id && (
                            <Button
                              size="sm"
                              variant={u.status === 'ACTIVE' ? 'danger' : 'primary'}
                              loading={actingStatusId === u.id}
                              onClick={() => void handleToggleStatus(u)}
                            >
                              {u.status === 'ACTIVE' ? 'Tạm khóa' : 'Mở lại'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Multi-Role Assignment Modal */}
        {editingUser && (
          <ModalDialog
            isOpen={Boolean(editingUser)}
            onClose={() => setEditingUser(null)}
            title={`Phân quyền đa vai trò — ${editingUser.fullName}`}
          >
            <form onSubmit={(e) => void handleSaveRoles(e)} className="space-y-4">
              <p className="text-xs text-slate-600">
                Tài khoản: <strong>{editingUser.email}</strong>. Chọn một hoặc nhiều vai trò để mở không gian làm việc tương ứng trong Account Center:
              </p>

              <div className="space-y-2">
                {ASSIGNABLE_ROLES.map((roleKey) => {
                  const checked = draftRoles.includes(roleKey)
                  return (
                    <label
                      key={roleKey}
                      className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                        checked ? 'border-cyan-400 bg-cyan-50/50' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDraftRole(roleKey)}
                        className="mt-1 rounded border-slate-300 text-cyan-600"
                      />
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {ROLE_META[roleKey].label} ({roleKey})
                        </p>
                        <p className="text-xs text-slate-500">{ROLE_META[roleKey].tagline}</p>
                      </div>
                    </label>
                  )
                })}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setEditingUser(null)}>
                  Hủy
                </Button>
                <Button type="submit" loading={savingRoles}>
                  Lưu phân quyền
                </Button>
              </div>
            </form>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
