import { useCallback, useEffect, useState } from 'react'
import Badge from './Badge'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import ModalDialog from './ModalDialog'
import Skeleton from './Skeleton'
import { CheckCircleIcon, ShareIcon } from './Icons'
import { fetchPostShareKitApi, PostSocialShareKit, ShareTemplateItem } from '../services/postApi'

interface SocialShareModalProps {
  postId: number | null
  isOpen: boolean
  onClose: () => void
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator?.clipboard?.writeText) {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 700)),
      ])
      return true
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export default function SocialShareModal({ postId, isOpen, onClose }: SocialShareModalProps) {
  const [kit, setKit] = useState<PostSocialShareKit | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeTemplateId, setActiveTemplateId] = useState<ShareTemplateItem['id']>('TRANSPARENT_COST')
  const [draftCaption, setDraftCaption] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)

  const loadKit = useCallback(async () => {
    if (!postId || !isOpen) return
    setLoading(true)
    setError(null)
    setFeedback(null)
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : undefined
      const data = await fetchPostShareKitApi(postId, origin)
      setKit(data)
      const firstTpl = data.templates[0]
      if (firstTpl) {
        setActiveTemplateId(firstTpl.id)
        setDraftCaption(firstTpl.content)
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tạo bộ nội dung chia sẻ cho tin đăng này')
    } finally {
      setLoading(false)
    }
  }, [postId, isOpen])

  useEffect(() => {
    void loadKit()
  }, [loadKit])

  function selectTemplate(tpl: ShareTemplateItem) {
    setActiveTemplateId(tpl.id)
    setDraftCaption(tpl.content)
    setFeedback(null)
  }

  async function handleCopyLink() {
    if (!kit) return
    const ok = await copyTextToClipboard(kit.shareUrl)
    setFeedback(
      ok
        ? 'Đã sao chép đường dẫn bài đăng vào bộ nhớ tạm.'
        : `Hãy sao chép thủ công đường dẫn: ${kit.shareUrl}`
    )
  }

  async function handleCopyCaption() {
    const ok = await copyTextToClipboard(draftCaption)
    setFeedback(
      ok
        ? 'Đã sao chép toàn bộ nội dung chia sẻ minh bạch & đường dẫn vào bộ nhớ tạm.'
        : 'Trình duyệt chặn sao chép tự động — bạn có thể bôi đen ô nội dung để sao chép.'
    )
  }

  async function handleShareFacebook() {
    if (!kit) return
    await copyTextToClipboard(draftCaption)
    window.open(kit.platforms.facebook.shareDialogUrl, '_blank', 'noopener,noreferrer')
    setFeedback(
      'Đã mở hộp thoại chia sẻ Facebook chính thức trong thẻ mới và sao chép sẵn nội dung để bạn dán kèm bài đăng.'
    )
  }

  async function handleShareZalo() {
    if (!kit) return
    // Prefer OS-level Web Share API on devices where Zalo is registered in the native share sheet
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: kit.openGraphMeta.title,
          text: draftCaption,
          url: kit.shareUrl,
        })
        setFeedback('Đã mở khay chia sẻ của thiết bị (chọn Zalo để gửi cho người nhận).')
        return
      } catch (err: any) {
        if (err?.name === 'AbortError') return
      }
    }

    const copied = await copyTextToClipboard(draftCaption)
    window.open(kit.platforms.zalo.shareUrl, '_blank', 'noopener,noreferrer')
    setFeedback(
      copied
        ? 'Đã sao chép sẵn nội dung & liên kết vào bộ nhớ tạm và mở Zalo trong thẻ mới để bạn dán gửi người nhận (hệ thống không tự gửi tin nhắn thay bạn).'
        : 'Đã mở Zalo trong thẻ mới. Hãy sao chép nội dung bên dưới để gửi cho người nhận.'
    )
  }

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Chia sẻ tin đăng minh bạch (Facebook / Zalo)"
      description="Tạo liên kết và nội dung chia sẻ kèm bảng chi phí TrueRent minh bạch — người dùng chủ động kiểm tra trước khi đăng."
      width={640}
    >
      <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1" data-testid="social-share-modal">
        {error && <ErrorMessage message={error} />}

        {feedback && (
          <div
            role="status"
            data-testid="social-share-feedback"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 flex items-start gap-2"
          >
            <CheckCircleIcon className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>{feedback}</span>
          </div>
        )}

        {loading || !kit ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        ) : (
          <>
            {!kit.isPublicStatus && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                Lưu ý: Tin đăng này chưa ở trạng thái Đang hiển thị công khai — hãy xuất bản tin trước khi gửi liên kết cho người tìm trọ.
              </div>
            )}

            {/* 1. Direct Link Copy */}
            <div className="space-y-1.5">
              <label htmlFor="social-share-url" className="text-xs font-bold text-slate-700">
                Đường dẫn trực tiếp đến bài đăng
              </label>
              <div className="flex gap-2">
                <input
                  id="social-share-url"
                  type="text"
                  readOnly
                  value={kit.shareUrl}
                  className="input-field text-xs bg-slate-50 font-mono flex-1"
                />
                <Button type="button" size="sm" variant="secondary" onClick={() => void handleCopyLink()}>
                  Sao chép liên kết
                </Button>
              </div>
            </div>

            {/* 2. Template Selector & Editable Caption */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">Chọn mẫu nội dung chia sẻ:</span>
                {kit.isDemo && <Badge label="Tin mẫu DEMO" variant="warning" />}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {kit.templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    data-testid={`share-tpl-${tpl.id}`}
                    onClick={() => selectTemplate(tpl)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition-colors ${
                      activeTemplateId === tpl.id
                        ? 'bg-[#0F2942] text-white border-[#0F2942]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-cyan-300'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              <textarea
                aria-label="Nội dung chia sẻ có thể chỉnh sửa"
                rows={8}
                value={draftCaption}
                onChange={(e) => setDraftCaption(e.target.value)}
                className="input-field text-xs leading-relaxed font-sans"
              />

              <div className="flex justify-end">
                <Button type="button" size="sm" variant="secondary" onClick={() => void handleCopyCaption()}>
                  Sao chép nội dung & liên kết
                </Button>
              </div>
            </div>

            {/* 3. Platform Share Actions: Facebook & Zalo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                data-testid="share-btn-facebook"
                onClick={() => void handleShareFacebook()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-bold px-4 py-2.5 text-xs sm:text-sm transition-colors shadow-sm"
              >
                <ShareIcon className="w-4 h-4" />
                <span>Chia sẻ lên Facebook</span>
              </button>

              <button
                type="button"
                data-testid="share-btn-zalo"
                onClick={() => void handleShareZalo()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0068FF] hover:bg-[#0057D9] text-white font-bold px-4 py-2.5 text-xs sm:text-sm transition-colors shadow-sm"
              >
                <ShareIcon className="w-4 h-4" />
                <span>Chia sẻ qua Zalo</span>
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-[11px] text-slate-600 space-y-1 leading-relaxed">
              <p>• <strong>Facebook:</strong> {kit.platforms.facebook.guidance}</p>
              <p>• <strong>Zalo:</strong> {kit.platforms.zalo.guidance}</p>
              <p className="text-slate-500 pt-0.5">{kit.complianceNote}</p>
            </div>
          </>
        )}
      </div>
    </ModalDialog>
  )
}
