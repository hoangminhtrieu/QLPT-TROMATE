import axios from 'axios'

export interface GeocodePlace {
  label: string
  lat: number
  lng: number
}

export interface ChatConversationItem {
  id: number
  postId: number
  seekerId: number
  ownerId: number
  lastMessageAt: string
  post: {
    id: number
    title: string
    price: number | null
    location: string
    status?: string
    isDemo?: boolean
  }
  isDemoConversation?: boolean
  otherUser: {
    id: number
    fullName: string
    avatarUrl: string | null
  } | null
  lastMessage?: {
    id: number
    senderId: number
    content: string
    readAt: string | null
    createdAt: string
  } | null
  unreadCount?: number
  isBlocked: boolean
}

export interface ChatMessageItem {
  id: number
  conversationId: number
  senderId: number
  content: string
  readAt: string | null
  createdAt: string
}

export async function geocodeSearchApi(q: string) {
  const res = await axios.get<{
    data: { items: GeocodePlace[]; source: string; fallbackNotice?: string }
  }>('/api/v1/posts/geocode', { params: { q } })
  return res.data.data
}

export async function fetchInboxApi(page = 1, limit = 20) {
  const res = await axios.get<{
    data: {
      items: ChatConversationItem[]
      total: number
      totalUnread: number
      page: number
      limit: number
      hasMore: boolean
    }
  }>('/api/v1/chat/conversations', { params: { page, limit } })
  return res.data.data
}

export async function startConversationApi(postId: number) {
  const res = await axios.post<{ data: ChatConversationItem }>('/api/v1/chat/conversations', { postId })
  return res.data.data
}

export async function fetchMessagesApi(conversationId: number) {
  const res = await axios.get<{
    data: { conversation: ChatConversationItem; messages: ChatMessageItem[] }
  }>(`/api/v1/chat/conversations/${conversationId}/messages`)
  return res.data.data
}

export async function sendMessageRestApi(conversationId: number, content: string) {
  const res = await axios.post<{ data: ChatMessageItem }>(
    `/api/v1/chat/conversations/${conversationId}/messages`,
    { content }
  )
  return res.data.data
}

export async function markConversationReadApi(conversationId: number) {
  const res = await axios.post(`/api/v1/chat/conversations/${conversationId}/read`)
  return res.data.data
}

export async function blockChatUserApi(blockedUserId: number, reason: string) {
  const res = await axios.post('/api/v1/chat/block', { blockedUserId, reason })
  return res.data.data
}

export async function unblockChatUserApi(blockedUserId: number) {
  const res = await axios.delete(`/api/v1/chat/block/${blockedUserId}`)
  return res.data.data
}

export async function reportChatUserApi(conversationId: number, reason: string, detail?: string) {
  const res = await axios.post(`/api/v1/chat/conversations/${conversationId}/report`, { reason, detail })
  return res.data.data
}
