import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { io, Socket } from 'socket.io-client'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import { useAuth } from '../services/authContext'
import {
  blockChatUserApi,
  ChatConversationItem,
  ChatMessageItem,
  fetchInboxApi,
  fetchMessagesApi,
  markConversationReadApi,
  reportChatUserApi,
  sendMessageRestApi,
  unblockChatUserApi,
} from '../services/chatApi'

export default function ChatPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeIdParam = Number(searchParams.get('c') || 0)

  const [inbox, setInbox] = useState<ChatConversationItem[]>([])
  const [totalUnread, setTotalUnread] = useState(0)
  const [page, setPage] = useState(1)
  const [hasMoreInbox, setHasMoreInbox] = useState(false)
  const [loadingInbox, setLoadingInbox] = useState(true)

  const [activeConv, setActiveConv] = useState<ChatConversationItem | null>(null)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [socketConnected, setSocketConnected] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Block / Report modal state (US-110)
  const [safetyModal, setSafetyModal] = useState<'block' | 'report' | null>(null)
  const [safetyReason, setSafetyReason] = useState('')
  const [safetyDetail, setSafetyDetail] = useState('')
  const [submittingSafety, setSubmittingSafety] = useState(false)

  const socketRef = useRef<Socket | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const loadInbox = useCallback(async (pageNum = 1) => {
    try {
      const res = await fetchInboxApi(pageNum, 20)
      setInbox(res.items)
      setTotalUnread(res.totalUnread)
      setPage(res.page)
      setHasMoreInbox(res.hasMore)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải hộp thư hội thoại')
    } finally {
      setLoadingInbox(false)
    }
  }, [])

  const loadConversation = useCallback(
    async (convId: number) => {
      if (!convId) return
      setLoadingMsgs(true)
      setError(null)
      try {
        const res = await fetchMessagesApi(convId)
        setActiveConv(res.conversation)
        setMessages(res.messages)
        await markConversationReadApi(convId).catch(() => {})
        await loadInbox(page)
        socketRef.current?.emit('conversation:join', convId)
      } catch (err: any) {
        setError(err?.response?.data?.error?.message || 'Không thể mở cuộc hội thoại này')
      } finally {
        setLoadingMsgs(false)
      }
    },
    [loadInbox, page]
  )

  // Initial inbox load
  useEffect(() => {
    void loadInbox(1)
  }, [loadInbox])

  // Load selected conversation when ?c= changes
  useEffect(() => {
    if (activeIdParam > 0) {
      void loadConversation(activeIdParam)
    }
  }, [activeIdParam, loadConversation])

  // Socket.IO connection with reconnect resync (US-108)
  useEffect(() => {
    if (!user) return
    const socket = io(window.location.origin, {
      path: '/socket.io',
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    })
    socketRef.current = socket

    socket.on('connect', () => {
      setSocketConnected(true)
      if (activeIdParam > 0) {
        socket.emit('conversation:join', activeIdParam)
        // Resync messages on reconnect so no message is ever lost (US-108 AC)
        void fetchMessagesApi(activeIdParam)
          .then((res) => setMessages(res.messages))
          .catch(() => {})
      }
    })

    socket.on('disconnect', () => {
      setSocketConnected(false)
    })

    socket.on('message:new', (msg: ChatMessageItem) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
      if (msg.senderId !== user.id && msg.conversationId === activeIdParam) {
        void markConversationReadApi(msg.conversationId).catch(() => {})
      }
      void loadInbox(page)
    })

    socket.on('inbox:update', () => {
      void loadInbox(page)
    })

    socket.on('conversation:read', (payload: { conversationId: number; readAt: string }) => {
      if (payload.conversationId === activeIdParam) {
        setMessages((prev) =>
          prev.map((m) => (m.senderId === user.id && !m.readAt ? { ...m, readAt: payload.readAt } : m))
        )
      }
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [user, activeIdParam, loadInbox, page])

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    if (!activeConv || !draft.trim() || sending) return
    setSending(true)
    setError(null)
    const text = draft.trim()
    try {
      const created = await sendMessageRestApi(activeConv.id, text)
      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]))
      setDraft('')
      void loadInbox(page)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể gửi tin nhắn')
    } finally {
      setSending(false)
    }
  }

  async function handleSafetySubmit(e: FormEvent) {
    e.preventDefault()
    if (!activeConv?.otherUser || !safetyReason.trim()) return
    setSubmittingSafety(true)
    setError(null)
    setNotice(null)
    try {
      if (safetyModal === 'block') {
        await blockChatUserApi(activeConv.otherUser.id, safetyReason.trim())
        setNotice('Đã chặn người dùng này. Tài khoản bị chặn sẽ không thể gửi tin nhắn mới.')
        setActiveConv((c) => (c ? { ...c, isBlocked: true } : c))
      } else if (safetyModal === 'report') {
        await reportChatUserApi(activeConv.id, safetyReason.trim(), safetyDetail.trim() || undefined)
        setNotice('Đã ghi nhận báo cáo spam/vi phạm trong cuộc hội thoại.')
      }
      setSafetyModal(null)
      setSafetyReason('')
      setSafetyDetail('')
      await loadInbox(page)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Thao tác thất bại')
    } finally {
      setSubmittingSafety(false)
    }
  }

  async function handleUnblock() {
    if (!activeConv?.otherUser) return
    try {
      await unblockChatUserApi(activeConv.otherUser.id)
      setActiveConv((c) => (c ? { ...c, isBlocked: false } : c))
      setNotice('Đã bỏ chặn người dùng.')
      await loadInbox(page)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể bỏ chặn')
    }
  }

  return (
    <Layout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Hộp thư & Tin nhắn</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Trao đổi trực tiếp theo từng bài đăng · Chưa đọc: <strong>{totalUnread}</strong>
            </p>
          </div>
          <Badge
            label={socketConnected ? 'Trực tuyến' : 'Đang đồng bộ'}
            variant={socketConnected ? 'success' : 'neutral'}
          />
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Inbox Sidebar (US-109) */}
          <div className="lg:col-span-4 space-y-3">
            <Card>
              <h2 className="text-sm font-bold text-slate-900 mb-3">Cuộc hội thoại ({inbox.length})</h2>
              {loadingInbox ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-16 w-full rounded-xl" />
                  <Skeleton className="h-16 w-full rounded-xl" />
                </div>
              ) : inbox.length === 0 ? (
                <EmptyState
                  title="Chưa có hội thoại nào"
                  description="Mở chi tiết một bài đăng phòng trọ và bấm 'Nhắn tin với người đăng' để bắt đầu."
                  action={
                    <Link
                      to="/tim-phong"
                      className="inline-flex rounded-xl bg-[#0F2942] text-white px-4 py-2 text-xs font-semibold"
                    >
                      Tìm phòng ngay
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {inbox.map((conv) => {
                    const selected = conv.id === activeConv?.id
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => setSearchParams({ c: String(conv.id) })}
                        className={`w-full text-left p-3 rounded-xl transition-colors ${
                          selected ? 'bg-cyan-50 border border-cyan-200' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900 truncate flex items-center gap-1.5">
                            {(conv.isDemoConversation || conv.post.isDemo) && (
                              <span className="shrink-0">
                                <Badge label="DEMO" variant="warning" />
                              </span>
                            )}
                            <span className="truncate">{conv.otherUser?.fullName || 'Người dùng'}</span>
                          </span>
                          {(conv.unreadCount ?? 0) > 0 && (
                            <span className="rounded-full bg-cyan-600 text-white text-[11px] font-bold px-2 py-0.5">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-cyan-800 truncate mt-0.5">{conv.post.title}</p>
                        {conv.lastMessage && (
                          <p className="text-xs text-slate-500 truncate mt-1">{conv.lastMessage.content}</p>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}

              {(page > 1 || hasMoreInbox) && (
                <div className="flex justify-between pt-3 mt-3 border-t border-slate-100">
                  <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => void loadInbox(page - 1)}>
                    Trang trước
                  </Button>
                  <Button size="sm" variant="secondary" disabled={!hasMoreInbox} onClick={() => void loadInbox(page + 1)}>
                    Trang sau
                  </Button>
                </div>
              )}
            </Card>
          </div>

          {/* Active Chat Panel (US-107, US-108, US-110) */}
          <div className="lg:col-span-8">
            <Card>
              {!activeConv ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  Chọn một cuộc hội thoại ở danh sách bên trái để xem tin nhắn.
                </div>
              ) : (
                <div className="flex flex-col h-[540px]">
                  {/* Conversation Header */}
                  <div className="pb-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{activeConv.otherUser?.fullName || 'Người dùng'}</p>
                      <Link
                        to={`/posts/${activeConv.postId}`}
                        className="text-xs font-semibold text-cyan-700 hover:underline line-clamp-1"
                      >
                        Bài đăng: {activeConv.post.title}
                      </Link>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSafetyReason('Tin nhắn spam / quảng cáo')
                          setSafetyDetail('')
                          setSafetyModal('report')
                        }}
                      >
                        Báo cáo
                      </Button>
                      {activeConv.isBlocked ? (
                        <Button size="sm" variant="secondary" onClick={() => void handleUnblock()}>
                          Bỏ chặn
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            setSafetyReason('Làm phiền / spam')
                            setSafetyDetail('')
                            setSafetyModal('block')
                          }}
                        >
                          Chặn
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Demo Sandbox Isolation Banner */}
                  {(activeConv.isDemoConversation || activeConv.post.isDemo) && (
                    <div
                      role="note"
                      className="mt-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start sm:items-center gap-2.5"
                    >
                      <span className="shrink-0">
                        <Badge label="DEMO" variant="warning" />
                      </span>
                      <span>
                        Cuộc hội thoại minh họa — tin nhắn chỉ lưu trong tài khoản chủ nhà mẫu cô lập, không gửi đến người dùng thật.
                      </span>
                    </div>
                  )}

                  {/* Message List */}
                  <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
                    {loadingMsgs ? (
                      <Skeleton className="h-24 w-full rounded-xl" />
                    ) : messages.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        Chưa có tin nhắn nào. Hãy gửi lời chào để bắt đầu trao đổi.
                      </p>
                    ) : (
                      messages.map((m) => {
                        const mine = m.senderId === user?.id
                        return (
                          <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm ${
                                mine
                                  ? 'bg-[#0F2942] text-white rounded-br-sm'
                                  : 'bg-slate-100 text-slate-900 rounded-bl-sm'
                              }`}
                            >
                              <p className={`whitespace-pre-line break-words ${mine ? '!text-white' : 'text-slate-900'}`}>{m.content}</p>
                              <p className={`text-[10px] mt-1 ${mine ? 'text-slate-300' : 'text-slate-500'}`}>
                                {new Date(m.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                {mine && m.readAt ? ' · Đã xem' : ''}
                              </p>
                            </div>
                          </div>
                        )
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {/* Message Composer */}
                  {activeConv.isBlocked ? (
                    <div className="pt-3 border-t border-slate-200 text-xs text-rose-700 font-medium text-center">
                      Cuộc hội thoại đang bị chặn — không thể gửi thêm tin nhắn mới.
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleSend(e)} className="pt-3 border-t border-slate-200 flex gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="Nhập tin nhắn trao đổi về phòng..."
                        maxLength={2000}
                        className="input-field flex-1"
                        required
                      />
                      <Button type="submit" loading={sending}>Gửi</Button>
                    </form>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Report / Block Modal (US-110) */}
        {safetyModal && (
          <ModalDialog
            isOpen={Boolean(safetyModal)}
            onClose={() => setSafetyModal(null)}
            title={safetyModal === 'block' ? 'Chặn người dùng này' : 'Báo cáo spam / vi phạm'}
          >
            <form onSubmit={(e) => void handleSafetySubmit(e)} className="space-y-4">
              <div className="form-group">
                <label htmlFor="safety-reason" className="label">Lý do *</label>
                <input
                  id="safety-reason"
                  type="text"
                  required
                  minLength={3}
                  maxLength={255}
                  value={safetyReason}
                  onChange={(e) => setSafetyReason(e.target.value)}
                  className="input-field"
                />
              </div>
              {safetyModal === 'report' && (
                <div className="form-group">
                  <label htmlFor="safety-detail" className="label">Chi tiết thêm (tùy chọn)</label>
                  <textarea
                    id="safety-detail"
                    rows={3}
                    maxLength={500}
                    value={safetyDetail}
                    onChange={(e) => setSafetyDetail(e.target.value)}
                    className="input-field"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setSafetyModal(null)}>Hủy</Button>
                <Button type="submit" variant="danger" loading={submittingSafety}>
                  {safetyModal === 'block' ? 'Xác nhận chặn' : 'Gửi báo cáo'}
                </Button>
              </div>
            </form>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
