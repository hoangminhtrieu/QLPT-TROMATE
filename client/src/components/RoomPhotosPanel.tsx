import { FormEvent, useEffect, useState } from 'react'
import axios from 'axios'
import Button from './Button'
import Card from './Card'
import ErrorMessage from './ErrorMessage'
import Spinner from './Spinner'
import { roomError } from '../services/roomApiError'

type Photo = { id: number; position: number }
const allowed = 'image/jpeg,image/png,image/webp'
const maxPhotoBytes = 2 * 1024 * 1024
const maxPhotos = 12

export default function RoomPhotosPanel({ url, roomNumber, onClose, onChange }: {
  url: string
  roomNumber: string
  onClose: () => void
  onChange: () => void
}) {
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const photoUrl = `${url}/photos`

  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: Photo[] }>(photoUrl, { signal: controller.signal })
      .then(({ data }) => { setPhotos(data.data); setError('') })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(roomError(reason)) })
    return () => controller.abort()
  }, [photoUrl, reload])

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const files = new FormData(form).getAll('photos').filter((item): item is File => typeof item !== 'string' && item.size > 0)
    setError('')
    setNotice('')
    if (files.length === 0 || files.length + (photos?.length ?? 0) > maxPhotos) {
      setError(`Chọn từ 1 đến ${maxPhotos} ảnh cho mỗi phòng.`)
      return
    }
    if (files.some((file) => !allowed.split(',').includes(file.type) || file.size > maxPhotoBytes)) {
      setError('Chỉ nhận JPEG, PNG hoặc WebP, tối đa 2 MB mỗi ảnh.')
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
        setNotice(`Đã tải ${saved}/${files.length} ảnh.`)
        onChange()
      }
      form.reset()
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

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg">Ảnh phòng {roomNumber}</h2>
        <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>Đóng ảnh phòng</Button>
      </div>
      <p id="room-photo-limits" className="text-sm text-slate-600">JPEG, PNG hoặc WebP. Tối đa 2 MB mỗi ảnh và {maxPhotos} ảnh mỗi phòng.</p>
      {error && <div role="alert"><ErrorMessage message={error} onRetry={() => setReload((version) => version + 1)} /></div>}
      {notice && <p role="status" className="text-sm text-teal-800">{notice}</p>}
      {photos ? (
        <>
          <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
            <label className="label min-w-0 flex-1">
              Chọn ảnh phòng
              <input type="file" name="photos" multiple required accept={allowed} disabled={pending || photos.length >= maxPhotos} aria-describedby="room-photo-limits" className="input-field mt-1" />
            </label>
            <Button type="submit" loading={pending} disabled={photos.length >= maxPhotos}>Tải ảnh</Button>
          </form>
          {photos.length === 0 ? <p className="text-sm text-slate-600">Phòng chưa có ảnh.</p> : (
            <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {photos.map((photo, index) => (
                <li key={photo.id} className="overflow-hidden rounded-xl border border-slate-200">
                  <img loading="lazy" src={`${photoUrl}/${photo.id}`} alt={`Ảnh ${index + 1} của phòng ${roomNumber}`} className="aspect-[4/3] w-full bg-slate-100 object-cover" />
                  <div className="flex flex-wrap items-center gap-2 p-2">
                    <Button type="button" variant="secondary" disabled={pending || index === 0} aria-label={`Đưa ảnh ${index + 1} lên trước`} onClick={() => movePhoto(index, -1)}>Lên</Button>
                    <Button type="button" variant="secondary" disabled={pending || index === photos.length - 1} aria-label={`Đưa ảnh ${index + 1} xuống sau`} onClick={() => movePhoto(index, 1)}>Xuống</Button>
                    <Button type="button" variant="danger" disabled={pending} aria-label={`Xóa ảnh ${index + 1}`} onClick={() => {
                      if (window.confirm(`Xóa ảnh ${index + 1} của phòng ${roomNumber}?`)) {
                        void updatePhotos(() => axios.delete(`${photoUrl}/${photo.id}`), photos.filter(({ id }) => id !== photo.id), 'Đã xóa ảnh.')
                      }
                    }}>Xóa</Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      ) : !error && <Spinner />}
    </Card>
  )
}
