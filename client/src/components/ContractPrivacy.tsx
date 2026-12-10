import { FormEvent, useEffect, useState } from 'react'
import axios from 'axios'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import Spinner from './Spinner'

type PrivacyRequest = {
  id: number; tenantId: number; reason: string; status: 'PENDING' | 'RETAINED' | 'DOCUMENTS_DELETED'
  basis: string | null; deletedCount: number | null
}
type OwnerPrivacy = {
  identityDocuments: { id: number; tenantId: number; mediaType: string }[]
  privacyRequests: PrivacyRequest[]
}
type Participant = { id: number; name: string | null }

const status = { PENDING: 'Chờ xử lý', RETAINED: 'Đã ghi nhận quyết định giữ lại', DOCUMENTS_DELETED: 'Đã xử lý xóa giấy tờ' }
const documents = 'application/pdf,image/jpeg,image/png,image/webp'

function usePrivacy<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [version, setVersion] = useState(0)
  const reload = () => { setError(''); setVersion((current) => current + 1) }
  function readError(reason: unknown) {
    const response = axios.isAxiosError<{ error: { message?: string; details?: Record<string, string[]> } }>(reason)
      ? reason.response?.data.error : undefined
    setError(Object.values(response?.details ?? {}).flat()[0] ?? response?.message ?? 'Không thể hoàn tất thao tác. Vui lòng thử lại.')
  }
  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: T }>(url, { signal: controller.signal })
      .then(({ data: result }) => setData(result.data))
      .catch((reason: unknown) => { if (!controller.signal.aborted) readError(reason) })
    return () => controller.abort()
  }, [url, version])

  async function save(action: () => Promise<unknown>, success: string) {
    setPending(true)
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(success)
      reload()
      return true
    } catch (reason) {
      readError(reason)
      return false
    } finally { setPending(false) }
  }
  return { data, error, setError, message, pending, reload, save }
}

function RequestSummary({ request }: { request: PrivacyRequest }) {
  return (
    <div className="space-y-1 break-words text-sm">
      <p className="font-semibold">Yêu cầu #{request.id} · {status[request.status]}</p>
      <p>Lý do · {request.reason}</p>
      {request.basis && <p>Căn cứ xử lý · {request.basis}</p>}
      {request.deletedCount !== null && <p>Số tệp đã xóa · {request.deletedCount}</p>}
    </div>
  )
}

export function OwnerContractPrivacy({ contractId, participants }: { contractId: number; participants: Participant[] }) {
  const url = `/api/v1/contracts/owner/${contractId}`
  const state = usePrivacy<OwnerPrivacy>(`${url}/privacy`)
  const participantName = (id: number) => participants.find((person) => person.id === id)?.name ?? `Người thuê #${id}`

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    const file = values.get('identity')
    if (!(file instanceof File) || file.size === 0 || file.size > 2 * 1024 * 1024 || !documents.split(',').includes(file.type)) {
      state.setError('Chọn tệp PDF, JPEG, PNG hoặc WebP, tối đa 2 MB.')
      return
    }
    const tenant = values.get('tenant')
    if (await state.save(() => axios.post(`${url}/identity/${tenant}`, file, { headers: { 'Content-Type': file.type } }), 'Đã lưu giấy tờ riêng tư.')) form.reset()
  }

  async function review(event: FormEvent<HTMLFormElement>, requestId: number) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    if (body.outcome === 'DOCUMENTS_DELETED' && !window.confirm('Xóa giấy tờ của người gửi trong hợp đồng này?')) return
    await state.save(() => axios.put(`${url}/privacy/${requestId}`, body), 'Đã lưu kết quả xử lý.')
  }

  return (
    <div className="space-y-4">
      {state.error && <div role="alert"><ErrorMessage message={state.error} onRetry={state.reload} /></div>}
      {state.message && <p role="status" className="text-sm text-teal-800">{state.message}</p>}
      {!state.data && !state.error && <Spinner />}
      {state.data && <>
        <p className="text-sm text-slate-600">Giấy tờ định danh là tùy chọn. Chủ trọ được cấp quyền có thể tải xuống trong hợp đồng này.</p>
        {participants.length > 0 && (
          <form onSubmit={(event) => void upload(event)} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="label">Người sở hữu giấy tờ<select name="tenant" className="input-field mt-1" required defaultValue="" disabled={state.pending}>
              <option value="" disabled>Chọn người thuê</option>
              {participants.map(({ id }) => <option key={id} value={id}>{participantName(id)}</option>)}
            </select></label>
            <label className="label min-w-0">Tệp định danh (tối đa 2 MB)
              <input name="identity" type="file" accept={documents} required disabled={state.pending} className="input-field mt-1" />
            </label>
            <div className="pb-1"><Button type="submit" loading={state.pending}>Lưu giấy tờ</Button></div>
          </form>
        )}
        <ul className="space-y-2">
          {state.data.identityDocuments.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm">
              <span>Giấy tờ #{file.id} · {participantName(file.tenantId)}</span>
              <a className="btn-secondary" href={`${url}/identity/${file.id}`} download>Tải giấy tờ #{file.id}</a>
            </li>
          ))}
        </ul>
        <h4 className="font-semibold">Yêu cầu xóa giấy tờ</h4>
        {state.data.privacyRequests.length === 0 && <p className="text-sm text-slate-600">Chưa có yêu cầu.</p>}
        {state.data.privacyRequests.map((request) => (
          <section key={request.id} className="space-y-3 rounded-lg border border-slate-200 p-3">
            <p className="text-sm text-slate-600">Người gửi · {participantName(request.tenantId)}</p>
            <RequestSummary request={request} />
            {request.status === 'PENDING' && (
              <form onSubmit={(event) => void review(event, request.id)} className="space-y-2">
                <label className="label">Kết quả
                  <select required name="outcome" className="input-field mt-1" defaultValue="" disabled={state.pending}>
                    <option value="" disabled>Chọn kết quả</option>
                    <option value="RETAINED">Giữ giấy tờ theo căn cứ ghi nhận</option>
                    <option value="DOCUMENTS_DELETED">Xóa giấy tờ của người gửi</option>
                  </select>
                </label>
                <label className="label">Căn cứ xử lý và lưu giữ dữ liệu
                  <textarea name="basis" rows={2} maxLength={500} required disabled={state.pending} className="input-field mt-1" />
                </label>
                <Button type="submit" loading={state.pending}>Lưu kết quả</Button>
              </form>
            )}
          </section>
        ))}
      </>}
    </div>
  )
}

export function TenantContractPrivacy({ contractId }: { contractId: number }) {
  const url = `/api/v1/contracts/mine/${contractId}/privacy`
  const state = usePrivacy<PrivacyRequest[]>(url)

  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (await state.save(() => axios.post(url, { reason: new FormData(form).get('reason') }), 'Đã gửi yêu cầu xóa giấy tờ.')) form.reset()
  }

  return (
    <div className="space-y-3">
      {state.error && <div role="alert"><ErrorMessage message={state.error} onRetry={state.reload} /></div>}
      {state.message && <p role="status" className="text-sm text-teal-800">{state.message}</p>}
      {!state.data && !state.error && <Spinner />}
      {state.data && (
        <>
          <p className="text-sm text-slate-600">Yêu cầu áp dụng cho giấy tờ định danh của bạn trong hợp đồng này.</p>
          {!state.data.some((item) => item.status === 'PENDING') && (
            <form onSubmit={(event) => void request(event)} className="space-y-2">
              <label className="label">Lý do yêu cầu xóa<textarea required name="reason" maxLength={500} rows={2} className="input-field mt-1" /></label>
              <Button type="submit" loading={state.pending}>Gửi yêu cầu</Button>
            </form>
          )}
          {state.data.map((item) => <RequestSummary key={item.id} request={item} />)}
        </>
      )}
    </div>
  )
}
