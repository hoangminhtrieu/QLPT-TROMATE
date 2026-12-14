import { FormEvent, useCallback, useEffect, useState } from 'react'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Skeleton from '../components/Skeleton'
import { useAuth } from '../services/authContext'
import {
  adminReplySupportTicketApi,
  createSupportTicketApi,
  fetchSupportTicketsApi,
  normalizeFrontendRoles,
  SupportCategory,
  SupportStatus,
  SupportTicketItem,
} from '../services/accountCenterApi'

const FAQ_ITEMS = [
  {
    role: 'Chung',
    q: 'Làm thế nào để chuyển đổi giữa vai trò Chủ trọ, Khách thuê hoặc Cộng tác viên trên cùng một tài khoản?',
    a: 'Nếu tài khoản của bạn đã được cấp nhiều vai trò (US-015), bạn có thể đổi ngữ cảnh sử dụng ngay tại mục "Chuyển ngữ cảnh vai trò" ở đầu thanh điều hướng bên trái hoặc trên Bảng điều khiển.',
  },
  {
    role: 'Chủ trọ & CTV',
    q: 'Vì sao phòng đã có hợp đồng ACTIVE không thể đăng tin Cho thuê công khai?',
    a: 'Theo quy tắc đồng bộ phòng thực (US-091 & US-127), chỉ phòng ở trạng thái AVAILABLE và không bị ẩn mới được xuất bản tin FOR_RENT để đảm bảo người tìm trọ không gặp tin ảo.',
  },
  {
    role: 'Thanh toán & Hóa đơn',
    q: 'Vì sao sau khi quét mã VietQR chuyển khoản, hóa đơn chưa tự động đổi sang Đã thanh toán (PAID)?',
    a: 'Mã VietQR giúp điền chính xác số tài khoản, số tiền và nội dung chuyển khoản. Sau khi khách báo đã chuyển khoản, hóa đơn ở trạng thái Chờ xác nhận (PENDING_VERIFICATION) cho đến khi Chủ trọ đối soát thực tế và bấm xác nhận.',
  },
  {
    role: 'Người tìm trọ',
    q: 'Dự toán chi phí TrueRent trên trang chi tiết tin đăng có phải là hóa đơn phải đóng không?',
    a: 'Không. TrueRent là công cụ minh bạch giúp ước tính tổng tiền định kỳ hàng tháng và chi phí tháng đầu (gồm tiền cọc) dựa trên mức điện nước bạn dự kiến sử dụng trước khi liên hệ chủ trọ.',
  },
  {
    role: 'Cộng tác viên',
    q: 'Khi nào hoa hồng giới thiệu (Referral Lead) được ghi nhận là Đã thanh toán (PAID)?',
    a: 'Mọi lead mới đều khởi tạo với trạng thái hoa hồng UNPAID. Chủ trọ sẽ cập nhật tiến độ tiếp khách và chỉ chuyển sang PAID sau khi hoàn tất đối soát thực tế với CTV.',
  },
]

const CATEGORY_LABEL: Record<SupportCategory, string> = {
  GENERAL: 'Câu hỏi chung',
  ACCOUNT: 'Tài khoản & Phân quyền',
  LISTING: 'Đăng tin & Kiểm duyệt',
  BILLING: 'Hợp đồng, Hóa đơn & VietQR',
  TECHNICAL: 'Sự cố kỹ thuật',
}

const STATUS_META: Record<SupportStatus, { label: string; variant: 'warning' | 'cyan' | 'success' }> = {
  OPEN: { label: 'Mới tiếp nhận', variant: 'warning' },
  IN_PROGRESS: { label: 'Đang xử lý', variant: 'cyan' },
  RESOLVED: { label: 'Đã giải quyết', variant: 'success' },
}

export default function AccountSupportPage() {
  const auth = useAuth()
  const roles = normalizeFrontendRoles(auth.user?.roles)
  const isAdmin = roles.includes('ADMIN') && auth.activeRole === 'ADMIN'

  const [tickets, setTickets] = useState<SupportTicketItem[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // New ticket state
  const [category, setCategory] = useState<SupportCategory>('GENERAL')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Admin reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({})
  const [actingId, setActingId] = useState<number | null>(null)

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const items = await fetchSupportTicketsApi({
        scope: isAdmin ? 'all' : 'mine',
        status: statusFilter || undefined,
      })
      setTickets(items)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách yêu cầu hỗ trợ')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, statusFilter])

  useEffect(() => {
    void loadTickets()
  }, [loadTickets])

  async function handleSubmitTicket(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setSubmitting(true)
    try {
      await createSupportTicketApi({
        category,
        subject: subject.trim(),
        message: message.trim(),
        roleContext: auth.activeRole,
      })
      setSubject('')
      setMessage('')
      setNotice('Đã gửi yêu cầu hỗ trợ thành công. Quản trị viên sẽ phản hồi ngay trên hệ thống.')
      await loadTickets()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể gửi yêu cầu hỗ trợ')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAdminUpdate(ticket: SupportTicketItem, nextStatus: SupportStatus) {
    setActingId(ticket.id)
    setError(null)
    setNotice(null)
    try {
      const reply = (replyDrafts[ticket.id] ?? ticket.adminReply ?? '').trim()
      await adminReplySupportTicketApi(ticket.id, {
        status: nextStatus,
        adminReply: reply || undefined,
      })
      setNotice(`Đã cập nhật phiếu hỗ trợ #${ticket.id} sang trạng thái ${STATUS_META[nextStatus].label}.`)
      await loadTickets()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Cập nhật phiếu hỗ trợ thất bại')
    } finally {
      setActingId(null)
    }
  }

  return (
    <Layout
      breadcrumbs={[
        { label: 'Trung tâm tài khoản', to: '/dashboard' },
        { label: 'Trung tâm hỗ trợ & FAQ' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-7">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Trung tâm hỗ trợ & Giải đáp</h1>
          <p className="text-sm text-slate-600 mt-1">
            {isAdmin
              ? 'Tiếp nhận và giải quyết các yêu cầu hỗ trợ kỹ thuật, phân quyền và nghiệp vụ từ người dùng.'
              : 'Tra cứu nhanh câu hỏi thường gặp hoặc gửi yêu cầu hỗ trợ trực tiếp tới đội ngũ vận hành TrọMate.'}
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

        {/* Create Ticket Form (shown for all users; admins can also test/view queue below) */}
        {!isAdmin && (
          <Card title="Gửi yêu cầu hỗ trợ mới">
            <form onSubmit={(e) => void handleSubmitTicket(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="form-group">
                  <label htmlFor="sup-cat" className="label">
                    Nhóm vấn đề
                  </label>
                  <select
                    id="sup-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportCategory)}
                    className="input-field"
                  >
                    {(Object.keys(CATEGORY_LABEL) as SupportCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {CATEGORY_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group sm:col-span-2">
                  <label htmlFor="sup-subj" className="label">
                    Tiêu đề yêu cầu *
                  </label>
                  <input
                    id="sup-subj"
                    type="text"
                    required
                    minLength={5}
                    maxLength={180}
                    placeholder="VD: Đề nghị mở thêm quyền Cộng tác viên hoặc kiểm tra trạng thái bài đăng..."
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="sup-msg" className="label">
                  Mô tả chi tiết *
                </label>
                <textarea
                  id="sup-msg"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={2000}
                  placeholder="Nêu rõ mã bài đăng, mã phòng hoặc tình huống bạn cần hỗ trợ..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" loading={submitting}>
                  Gửi phiếu hỗ trợ
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Tickets List & Status Tracking */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              {isAdmin ? `Hàng đợi phiếu hỗ trợ toàn hệ thống (${tickets.length})` : `Lịch sử yêu cầu hỗ trợ của tôi (${tickets.length})`}
            </h2>
            <select
              aria-label="Lọc trạng thái phiếu hỗ trợ"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="OPEN">Mới tiếp nhận</option>
              <option value="IN_PROGRESS">Đang xử lý</option>
              <option value="RESOLVED">Đã giải quyết</option>
            </select>
          </div>

          {loading ? (
            <div className="space-y-3">
              <Skeleton height={96} width="100%" />
              <Skeleton height={96} width="100%" />
            </div>
          ) : tickets.length === 0 ? (
            <Card>
              <EmptyState
                title="Chưa có yêu cầu hỗ trợ nào"
                description="Các phiếu hỗ trợ bạn gửi sẽ hiển thị tiến độ tiếp nhận và phản hồi chính thức tại đây."
              />
            </Card>
          ) : (
            <div className="space-y-3.5">
              {tickets.map((t) => {
                const st = STATUS_META[t.status] || STATUS_META.OPEN
                return (
                  <Card key={t.id}>
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge label={st.label} variant={st.variant} />
                          <Badge label={CATEGORY_LABEL[t.category] || t.category} variant="neutral" />
                          <span className="text-xs text-slate-500">Vai trò gửi: {t.roleContext}</span>
                        </div>
                        <span className="text-xs text-slate-400">
                          Phiếu #{t.id} · {new Date(t.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900">{t.subject}</h3>
                      <p className="text-sm text-slate-700 whitespace-pre-line">{t.message}</p>

                      {isAdmin && t.user && (
                        <p className="text-xs text-slate-500">
                          Người gửi: <strong>{t.user.fullName}</strong> ({t.user.email} · #{t.user.id})
                        </p>
                      )}

                      {t.adminReply && (
                        <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3 text-xs sm:text-sm text-cyan-950">
                          <strong>Phản hồi từ Quản trị viên:</strong> {t.adminReply}
                        </div>
                      )}

                      {isAdmin && (
                        <div className="pt-2 border-t border-slate-100 space-y-2.5">
                          <input
                            type="text"
                            maxLength={1000}
                            value={replyDrafts[t.id] ?? t.adminReply ?? ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                            }
                            placeholder="Nhập nội dung hướng dẫn / phản hồi gửi tới người dùng..."
                            className="input-field text-sm"
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={actingId === t.id}
                              onClick={() => void handleAdminUpdate(t, 'IN_PROGRESS')}
                            >
                              Đánh dấu Đang xử lý
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              loading={actingId === t.id}
                              onClick={() => void handleAdminUpdate(t, 'RESOLVED')}
                            >
                              Phản hồi & Hoàn tất
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* FAQ Knowledge Base */}
        <Card title="Câu hỏi thường gặp (FAQ)">
          <div className="divide-y divide-slate-200">
            {FAQ_ITEMS.map((faq) => (
              <details key={faq.q} className="group py-3.5 first:pt-0 last:pb-0">
                <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-bold text-slate-900">
                  <span>
                    <span className="inline-block mr-2 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-cyan-800">
                      {faq.role}
                    </span>
                    {faq.q}
                  </span>
                  <span className="text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                </summary>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed pl-1">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </Card>
      </div>
    </Layout>
  )
}
