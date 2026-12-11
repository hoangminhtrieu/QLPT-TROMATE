import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import Badge from './Badge'
import Button from './Button'
import Card from './Card'
import ErrorMessage from './ErrorMessage'
import ModalDialog from './ModalDialog'
import Spinner from './Spinner'
import { roomError } from '../services/roomApiError'

type Photo = { id: number; position: number }
type QueuedPhoto = {
  key: string
  file: File
  previewUrl: string
  width: number | null
  height: number | null
  valid: boolean
  reason?: string
}

const allowed = 'image/jpeg,image/png,image/webp'
const allowedTypes = allowed.split(',')
const maxPhotoBytes = 2 * 1024 * 1024
const maxPhotos = 12

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function inspectImageFile(file: File): Promise<QueuedPhoto> {
  const key = `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`
  if (!allowedTypes.includes(file.type)) {
    return Promise.resolve({
      key,
      file,
      previewUrl: '',
      width: null,
      height: null,
      valid: false,
      reason: 'Định dạng không hỗ trợ (chỉ nhận JPEG, PNG hoặc WebP).',
    })
  }
  if (file.size <= 0 || file.size > maxPhotoBytes) {
    return Promise.resolve({
      key,
      file,
      previewUrl: '',
      width: null,
      height: null,
      valid: false,
      reason: file.size <= 0 ? 'Tệp rỗng.' : 'Dung lượng vượt quá 2 MB.',
    })
  }
  if (typeof URL.createObjectURL !== 'function' || typeof Image === 'undefined') {
    return Promise.resolve({ key, file, previewUrl: '', width: null, height: null, valid: true })
  }

  return new Promise((resolve) => {
    const previewUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({
          key,
          file,
          previewUrl,
          width: img.naturalWidth,
          height: img.naturalHeight,
          valid: true,
        })
      } else {
        URL.revokeObjectURL(previewUrl)
        resolve({
          key,
          file,
          previewUrl: '',
          width: null,
          height: null,
          valid: false,
          reason: 'Không đọc được kích thước ảnh.',
        })
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(previewUrl)
      resolve({
        key,
        file,
        previewUrl: '',
        width: null,
        height: null,
        valid: false,
        reason: 'Tệp ảnh bị lỗi hoặc không giải mã được.',
      })
    }
    img.src = previewUrl
  })
}

export default function RoomPhotosPanel({ url, roomNumber, onClose, onChange }: {
  url: string
  roomNumber: string
  onClose: () => void
  onChange: () => void
}) {
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [queued, setQueued] = useState<QueuedPhoto[]>([])
  const [dimensions, setDimensions] = useState<Record<number, string>>({})
  const [inspectingPhoto, setInspectingPhoto] = useState<{ index: number; src: string } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const queuedRef = useRef<QueuedPhoto[]>([])
  const photoUrl = `${url}/photos`

  queuedRef.current = queued

  useEffect(() => {
    return () => {
      for (const item of queuedRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: Photo[] }>(photoUrl, { signal: controller.signal })
      .then(({ data }) => { setPhotos(data.data); setError('') })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(roomError(reason)) })
    return () => controller.abort()
  }, [photoUrl, reload])

  function clearQueue() {
    setQueued((current) => {
      for (const item of current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
      }
      return []
    })
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleSelectFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    setError('')
    setNotice('')
    for (const item of queued) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
    }
    if (selected.length === 0) {
      setQueued([])
      return
    }
    const inspected = await Promise.all(selected.map((file) => inspectImageFile(file)))
    setQueued(inspected)
    if (selected.length + (photos?.length ?? 0) > maxPhotos) {
      setError(`Phòng đã có ${photos?.length ?? 0}/${maxPhotos} ảnh. Hãy bớt số ảnh chọn tải lên.`)
    }
  }

  function removeQueuedItem(key: string) {
    setQueued((current) => {
      const target = current.find((item) => item.key === key)
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl)
      return current.filter((item) => item.key !== key)
    })
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const files = queued.length > 0
      ? queued.map((item) => item.file)
      : new FormData(form).getAll('photos').filter((item): item is File => typeof item !== 'string' && item.size > 0)
    setError('')
    setNotice('')
    if (files.length === 0 || files.length + (photos?.length ?? 0) > maxPhotos) {
      setError(`Chọn từ 1 đến ${maxPhotos - (photos?.length ?? 0)} ảnh cho phòng này (tối đa ${maxPhotos} ảnh/phòng).`)
      return
    }
    if (queued.some((item) => !item.valid) || files.some((file) => !allowedTypes.includes(file.type) || file.size > maxPhotoBytes)) {
      setError('Có tệp không hợp lệ. Chỉ nhận ảnh JPEG, PNG hoặc WebP giải mã được, tối đa 2 MB mỗi ảnh.')
      return
    }
    setPending(true)
    let saved = 0
    try {
      for (const file of files) {
        const { data } = await axios.post<{ data: Photo }>(photoUrl, file, { headers: { 'Content-Type': file.type } })
        const photo = data.data
        setPhotos((current) => [...(current ?? []), photo])
        saved += 1
      }
    } catch (reason) {
      setError(roomError(reason))
    } finally {
      if (saved > 0) {
        setNotice(`Đã tải và xác minh ${saved}/${files.length} ảnh phòng.`)
        onChange()
        clearQueue()
      }
      setPending(false)
    }
  }

  async function updatePhotos(action: () => Promise<unknown>, next: Photo[], success: string) {
    setPending(true)
    setError('')
    setNotice('')
    try {
      await action()
      setPhotos(next)
      setNotice(success)
      onChange()
    } catch (reason) {
      setError(roomError(reason))
    } finally {
      setPending(false)
    }
  }

  function movePhoto(index: number, offset: -1 | 1) {
    if (!photos) return
    const next = [...photos]
    const [moved] = next.splice(index, 1)
    next.splice(index + offset, 0, moved)
    void updatePhotos(() => axios.put(`${photoUrl}/order`, { ids: next.map(({ id }) => id) }), next, 'Đã lưu thứ tự ảnh.')
  }

  const remainingSlots = Math.max(0, maxPhotos - (photos?.length ?? 0))
  const hasInvalidQueued = queued.some((item) => !item.valid) || queued.length > remainingSlots

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg">Ảnh hiện trạng & bàn giao · Phòng {roomNumber}</h2>
          <p id="room-photo-limits" className="text-sm text-slate-600">
            JPEG, PNG hoặc WebP · Tối đa 2 MB/ảnh · Đã lưu {photos?.length ?? 0}/{maxPhotos} ảnh (ảnh đầu tiên là ảnh bìa khi đồng bộ tin đăng).
          </p>
        </div>
        <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Đóng ảnh phòng</Button>
      </div>
      {error && <div role="alert"><ErrorMessage message={error} onRetry={() => setReload((version) => version + 1)} /></div>}
      {notice && <p role="status" className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900">{notice}</p>}
      {photos ? (
        <>
          <form onSubmit={(e) => void upload(e)} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="label min-w-0 flex-1 mb-0">
                Chọn ảnh phòng
                <input
                  ref={fileInputRef}
                  type="file"
                  name="photos"
                  multiple
                  accept={allowed}
                  disabled={pending || photos.length >= maxPhotos}
                  aria-describedby="room-photo-limits"
                  onChange={(e) => void handleSelectFiles(e)}
                  className="input-field mt-1 bg-white"
                />
              </label>
              {queued.length > 0 && (
                <Button type="button" variant="secondary" disabled={pending} onClick={clearQueue}>
                  Bỏ chọn ({queued.length})
                </Button>
              )}
              <Button
                type="submit"
                loading={pending}
                disabled={photos.length >= maxPhotos || queued.length === 0 || hasInvalidQueued}
              >
                Tải ảnh
              </Button>
            </div>

            {queued.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold text-slate-700">
                  Xem trước & kiểm tra tệp trước khi tải lên ({queued.filter((q) => q.valid).length}/{queued.length} hợp lệ):
                </p>
                <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {queued.map((item) => (
                    <li
                      key={item.key}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 bg-white text-xs ${
                        item.valid ? 'border-emerald-200' : 'border-rose-300 bg-rose-50/40'
                      }`}
                    >
                      {item.previewUrl ? (
                        <img
                          src={item.previewUrl}
                          alt={`Xem trước ${item.file.name}`}
                          className="h-14 w-16 rounded-lg object-cover bg-slate-100 flex-shrink-0"
                        />
                      ) : (
                        <div className="h-14 w-16 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center font-bold flex-shrink-0">
                          Lỗi
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="truncate font-semibold text-slate-900" title={item.file.name}>{item.file.name}</p>
                        <p className="text-slate-500">
                          {formatSize(item.file.size)}
                          {item.width && item.height ? ` · ${item.width}×${item.height} px` : ''}
                        </p>
                        {item.valid ? (
                          <Badge label="Ảnh hợp lệ" variant="success" />
                        ) : (
                          <p className="text-rose-700 font-medium">{item.reason}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Bỏ tệp ${item.file.name}`}
                        onClick={() => removeQueuedItem(item.key)}
                        className="px-2 py-1 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>

          {photos.length === 0 ? (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
              Phòng chưa có ảnh thực tế. Hãy tải lên ít nhất 1 ảnh chụp phòng hoặc ảnh bàn giao thực tế trước khi đăng tin công khai.
            </p>
          ) : (
            <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {photos.map((photo, index) => {
                const src = `${photoUrl}/${photo.id}`
                const resLabel = dimensions[photo.id]
                return (
                  <li key={photo.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="relative">
                      <img
                        loading="lazy"
                        src={src}
                        alt={`Ảnh ${index + 1} của phòng ${roomNumber}`}
                        onLoad={(e) => {
                          const { naturalWidth, naturalHeight } = e.currentTarget
                          if (naturalWidth > 0 && naturalHeight > 0) {
                            setDimensions((curr) => (
                              curr[photo.id] ? curr : { ...curr, [photo.id]: `${naturalWidth}×${naturalHeight} px` }
                            ))
                          }
                        }}
                        className="aspect-[4/3] w-full bg-slate-100 object-cover"
                      />
                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        <Badge label={index === 0 ? 'Ảnh bìa (#1)' : `Ảnh #${index + 1}`} variant={index === 0 ? 'cyan' : 'neutral'} />
                        {resLabel && <Badge label={resLabel} variant="success" />}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 p-2.5">
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`Xem rõ ảnh ${index + 1}`}
                        onClick={() => setInspectingPhoto({ index: index + 1, src })}
                      >
                        Xem rõ
                      </Button>
                      <Button type="button" variant="secondary" disabled={pending || index === 0} aria-label={`Đưa ảnh ${index + 1} lên trước`} onClick={() => movePhoto(index, -1)}>Lên</Button>
                      <Button type="button" variant="secondary" disabled={pending || index === photos.length - 1} aria-label={`Đưa ảnh ${index + 1} xuống sau`} onClick={() => movePhoto(index, 1)}>Xuống</Button>
                      <Button type="button" variant="danger" disabled={pending} aria-label={`Xóa ảnh ${index + 1}`} onClick={() => {
                        if (window.confirm(`Xóa ảnh ${index + 1} của phòng ${roomNumber}?`)) {
                          void updatePhotos(() => axios.delete(`${photoUrl}/${photo.id}`), photos.filter(({ id }) => id !== photo.id), 'Đã xóa ảnh.')
                        }
                      }}>Xóa</Button>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </>
      ) : !error && <Spinner />}

      <ModalDialog
        isOpen={Boolean(inspectingPhoto)}
        onClose={() => setInspectingPhoto(null)}
        title={inspectingPhoto ? `Xác minh ảnh #${inspectingPhoto.index} · Phòng ${roomNumber}` : 'Xác minh ảnh'}
      >
        {inspectingPhoto && (
          <div className="space-y-3">
            <img
              src={inspectingPhoto.src}
              alt={`Ảnh đầy đủ #${inspectingPhoto.index} phòng ${roomNumber}`}
              className="max-h-[65vh] w-full rounded-xl bg-slate-100 object-contain"
            />
            <div className="flex justify-end">
              <Button type="button" variant="secondary" onClick={() => setInspectingPhoto(null)}>Đóng</Button>
            </div>
          </div>
        )}
      </ModalDialog>
    </Card>
  )
}
