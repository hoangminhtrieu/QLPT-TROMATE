import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import Button from '../components/Button'
import Card from '../components/Card'
import { OwnerContractPrivacy, TenantContractPrivacy } from '../components/ContractPrivacy'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Layout from '../components/Layout'
import Spinner from '../components/Spinner'
import { useAuth } from '../services/authContext'

type RoomLabel = { roomNumber: string; house: { name: string } }
type Contract = {
  id: number; startDate: string; endDate: string | null; endedOn: string | null; endReason: string | null
  monthlyRent: number; deposit: number; status: string; room: RoomLabel
}
type OwnerContract = Contract & {
  tenantId: number | null; tenantName: string | null; handoverId: number | null
  occupants: { tenantId: number; fullName: string | null }[]
  renewals: { id: number; previousStart: string; previousEnd: string; renewedUntil: string }[]
  depositEntries: { id: number; occurredOn: string; amount: string; voucher: string; kind: 'RECEIPT' | 'REFUND'; confirmedBy: string }[]
}
type Workbench = { rooms: (RoomLabel & { id: number })[]; contracts: OwnerContract[] }
type Alerts = { days: number; alerts: { id: number; room: RoomLabel; endDate: string; daysRemaining: number }[] }
type ApiError = { error?: { message?: string; details?: Record<string, string[]> } }
type Payload = Record<string, string | number>

const root = '/api/v1/contracts'
const ownerUrl = `${root}/owner`
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })
const formatDate = (value: string | null) => value ? date.format(new Date(value)) : 'Chưa xác định'
const statusNames: Record<string, string> = { DRAFT: 'Bản nháp', ACTIVE: 'Đang hiệu lực', ENDED: 'Đã kết thúc' }

function errorText(reason: unknown) {
  const error = axios.isAxiosError<ApiError>(reason) ? reason.response?.data.error : undefined
  return Object.values(error?.details ?? {}).flat()[0] ?? error?.message ?? 'Không thể hoàn tất thao tác. Vui lòng thử lại.'
}

function Field({ label, name, type = 'text', min, max, maxLength, defaultValue }: {
  label: string; name: string; type?: 'text' | 'email' | 'number' | 'date'; min?: number; max?: number
  maxLength?: number; defaultValue?: number
}) {
  return <label className="label">{label}<input className="input-field mt-1" name={name} type={type} required min={min} max={max} maxLength={maxLength} defaultValue={defaultValue} /></label>
}

function ActionForm({ label, disabled, numbers = [], onSave, children, reset = true }: {
  label: string; disabled: boolean; numbers?: string[]; reset?: boolean
  onSave: (body: Payload) => Promise<boolean>; children: ReactNode
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const body = Object.fromEntries([...new FormData(form)].map(([key, value]) =>
      [key, numbers.includes(key) ? Number(value) : String(value)]))
    if (await onSave(body) && reset) form.reset()
  }
  return (
    <form onSubmit={(event) => void submit(event)}>
      <fieldset disabled={disabled} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {children}
        <div className="pb-1"><Button type="submit" disabled={disabled}>{label}</Button></div>
      </fieldset>
    </form>
  )
}

function ContractSummary({ contract }: { contract: Contract }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg">Hợp đồng #{contract.id} · Phòng {contract.room.roomNumber}</h2>
        <span className={contract.status === 'ACTIVE' ? 'badge-success' : 'badge-neutral'}>{statusNames[contract.status] ?? contract.status}</span>
      </div>
      <p className="break-words text-sm text-slate-600">{contract.room.house.name} · {formatDate(contract.startDate)} – {formatDate(contract.endDate)}</p>
      <p className="text-sm">Tiền thuê {money.format(contract.monthlyRent)} / tháng · Cọc thỏa thuận {money.format(contract.deposit)}</p>
      {contract.endedOn && <p className="break-words text-sm">Trả phòng ngày {formatDate(contract.endedOn)} · {contract.endReason}</p>}
    </>
  )
}

export function TenantContractsPage() {
  const [contracts, setContracts] = useState<Contract[] | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [privacyContract, setPrivacyContract] = useState<number | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void axios.get<{ data: Contract[] }>(`${root}/mine`, { signal: controller.signal })
      .then(({ data }) => { setContracts(data.data); setError('') })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(errorText(reason)) })
    return () => controller.abort()
  }, [version])
  return (
    <Layout breadcrumbs={[{ label: 'Hợp đồng của tôi' }]}>
      <div className="page-container space-y-4 py-8">
        <h1>Hợp đồng của tôi</h1>
        {error && <ErrorMessage message={error} onRetry={() => setVersion((current) => current + 1)} />}
        {!contracts && !error && <Spinner />}
        {contracts?.length === 0 && <EmptyState title="Chưa có hợp đồng" description="Hợp đồng bạn tham gia sẽ xuất hiện tại đây." />}
        {contracts?.map((contract) => <Card key={contract.id} className="space-y-3">
          <ContractSummary contract={contract} />
          <Button type="button" variant="secondary" aria-expanded={privacyContract === contract.id} onClick={() =>
            setPrivacyContract(privacyContract === contract.id ? null : contract.id)}>Quyền riêng tư hồ sơ</Button>
          {privacyContract === contract.id && <TenantContractPrivacy contractId={contract.id} />}
        </Card>)}
      </div>
    </Layout>
  )
}

function OwnerContractCard({ contract, pending, submit }: {
  contract: OwnerContract; pending: boolean; submit: (path: string, body: Payload, message: string) => Promise<boolean>
}) {
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const participants = [
    ...(contract.tenantId ? [{ id: contract.tenantId, name: contract.tenantName }] : []),
    ...contract.occupants.map((person) => ({ id: person.tenantId, name: person.fullName })),
  ]
  return (
    <Card className="space-y-3">
      <ContractSummary contract={contract} />
      <p className="text-sm">Người thuê chính · {contract.tenantName ?? 'Chưa xác định'}</p>
      {contract.occupants.length > 0 && <p className="text-sm">Người ở cùng · {contract.occupants.map((person) => person.fullName ?? 'Tài khoản không còn khả dụng').join(', ')}</p>}
      {contract.handoverId && <p className="text-sm">Biên bản bàn giao #{contract.handoverId}</p>}
      <details className="space-y-4 border-t border-slate-100 pt-3">
        <summary className="cursor-pointer font-medium text-teal-800">Thao tác và lịch sử hợp đồng</summary>
        {contract.status === 'DRAFT' && (
          <Button type="button" disabled={pending} onClick={() => void submit('activate', {}, 'Đã kích hoạt hợp đồng và cập nhật trạng thái phòng.')}>Kích hoạt</Button>
        )}
        {['DRAFT', 'ACTIVE'].includes(contract.status) && (
          <ActionForm label="Thêm người ở cùng" disabled={pending} onSave={(body) => submit('occupants', body, 'Đã thêm người ở cùng.')}>
            <Field label="Email người ở cùng" name="email" type="email" maxLength={255} />
          </ActionForm>
        )}
        {contract.status === 'ACTIVE' && (
          <>
            <ActionForm label="Gia hạn" disabled={pending} onSave={(body) => submit('renew', body, 'Đã gia hạn và lưu kỳ cũ.')}>
              <Field label="Ngày kết thúc mới" name="endDate" type="date" />
            </ActionForm>
            <ActionForm label="Kết thúc và bàn giao" disabled={pending} onSave={(body) => submit('end', body, 'Đã kết thúc hợp đồng và lưu biên bản bàn giao.')}>
              <Field label="Ngày trả phòng" name="endedOn" type="date" />
              <Field label="Lý do kết thúc" name="reason" maxLength={500} />
              <Field label="Người xác nhận bàn giao" name="confirmedBy" maxLength={100} />
            </ActionForm>
          </>
        )}
        {contract.renewals.length > 0 && (
          <ul aria-label="Lịch sử gia hạn" className="space-y-1 text-sm">
            {contract.renewals.map((renewal) => <li key={renewal.id}>Kỳ cũ {formatDate(renewal.previousStart)} – {formatDate(renewal.previousEnd)} · Gia hạn đến {formatDate(renewal.renewedUntil)}</li>)}
          </ul>
        )}
        <section className="space-y-2 border-t border-slate-100 pt-3">
          <h3 className="text-base">Thu và hoàn cọc</h3>
          <ActionForm label="Ghi chứng từ" disabled={pending} numbers={['amount']} onSave={(body) => submit('deposits', body, 'Đã ghi chứng từ cọc.')}>
            <label className="label">Giao dịch<select name="kind" className="input-field mt-1"><option value="RECEIPT">Thu cọc</option><option value="REFUND">Hoàn cọc</option></select></label>
            <Field label="Số tiền (₫)" name="amount" type="number" min={0} max={999_999_999_999_999} />
            <Field label="Ngày giao dịch" name="occurredOn" type="date" />
            <Field label="Số chứng từ" name="voucher" maxLength={100} />
            <Field label="Người xác nhận giao dịch" name="confirmedBy" maxLength={100} />
          </ActionForm>
          {contract.depositEntries.length > 0 && <ul className="space-y-1 text-sm">{contract.depositEntries.map((entry) =>
            <li key={entry.id} className="break-words">{entry.kind === 'RECEIPT' ? 'Thu' : 'Hoàn'} {money.format(Number(entry.amount))} · {formatDate(entry.occurredOn)} · {entry.voucher} · {entry.confirmedBy}</li>)}</ul>}
        </section>
      </details>
      <div className="space-y-3 border-t border-slate-100 pt-3">
        <Button type="button" variant="secondary" aria-expanded={privacyOpen} onClick={() => setPrivacyOpen((open) => !open)}>Giấy tờ và yêu cầu riêng tư</Button>
        {privacyOpen && <OwnerContractPrivacy contractId={contract.id} participants={participants} />}
      </div>
    </Card>
  )
}

export default function OwnerContractsPage() {
  const { user } = useAuth()
  const [workbench, setWorkbench] = useState<Workbench | null>(null)
  const [alerts, setAlerts] = useState<Alerts | null>(null)
  const [version, setVersion] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([
      axios.get<{ data: Workbench }>(ownerUrl, { signal: controller.signal }),
      axios.get<{ data: Alerts }>(`${ownerUrl}/alerts`, { signal: controller.signal }),
    ]).then(([data, reminders]) => {
      setWorkbench(data.data.data)
      setAlerts(reminders.data.data)
      setLoadError('')
    }).catch((error: unknown) => { if (!controller.signal.aborted) setLoadError(errorText(error)) })
    return () => controller.abort()
  }, [version])

  async function save(method: 'post' | 'put', path: string, body: Payload, success: string) {
    setPending(true)
    setActionError('')
    setMessage('')
    try {
      await axios[method](`${ownerUrl}${path}`, body)
      setMessage(success)
      setVersion((current) => current + 1)
      return true
    } catch (reason) {
      setActionError(errorText(reason))
      return false
    } finally { setPending(false) }
  }

  return (
    <Layout breadcrumbs={[{ label: 'Hợp đồng' }]}>
      <div className="page-container space-y-5 py-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1>Quản lý hợp đồng</h1>
          {user?.roles.includes('TENANT') && <Link to="/my-contracts" className="btn-secondary">Hợp đồng tôi tham gia</Link>}
        </div>
        {loadError && <ErrorMessage message={loadError} onRetry={() => setVersion((current) => current + 1)} />}
        {actionError && <div role="alert"><ErrorMessage message={actionError} /></div>}
        {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
        {!workbench && !loadError && <Spinner />}
        {workbench && <Card className="space-y-3">
          <h2 className="text-xl">Lập hợp đồng nháp</h2>
          {workbench.rooms.length === 0 ? <p className="text-sm">Thêm phòng trong <Link to="/houses" className="text-teal-700 underline">Quản lý khu trọ</Link> trước khi lập hợp đồng.</p> : (
            <ActionForm label="Lưu bản nháp" disabled={pending} numbers={['roomId', 'monthlyRent', 'deposit']} onSave={(body) => save('post', '', body, 'Đã tạo hợp đồng nháp.')}>
              <label className="label">Phòng<select name="roomId" required defaultValue="" className="input-field mt-1">
                <option value="" disabled>Chọn phòng</option>
                {workbench.rooms.map((room) => <option key={room.id} value={room.id}>{room.house.name} · {room.roomNumber}</option>)}
              </select></label>
              <Field label="Email người thuê chính" name="tenantEmail" type="email" maxLength={255} />
              <Field label="Ngày bắt đầu" name="startDate" type="date" />
              <Field label="Ngày kết thúc" name="endDate" type="date" />
              <Field label="Tiền thuê / tháng (₫)" name="monthlyRent" type="number" min={1} max={999_999_999_999_999} />
              <Field label="Tiền cọc thỏa thuận (₫)" name="deposit" type="number" min={0} max={999_999_999_999_999} />
            </ActionForm>
          )}
        </Card>}
        {alerts && <Card className="space-y-3">
          <h2 className="text-xl">Hợp đồng sắp hết hạn</h2>
          <ActionForm key={alerts.days} label="Lưu ngưỡng" disabled={pending} reset={false} numbers={['days']} onSave={(body) => save('put', '/alerts/settings', body, 'Đã cập nhật ngưỡng cảnh báo.')}>
            <Field label="Số ngày báo trước" name="days" type="number" min={0} max={365} defaultValue={alerts.days} />
          </ActionForm>
          {alerts.alerts.length === 0 ? <p className="text-sm">Chưa có cảnh báo cần đọc.</p> : (
            <ul className="space-y-2">{alerts.alerts.map((alert) => (
              <li key={alert.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
                <span>Hợp đồng #{alert.id} · Phòng {alert.room.roomNumber} · Còn {alert.daysRemaining} ngày</span>
                <Button type="button" variant="secondary" disabled={pending}
                  onClick={() => void save('put', `/${alert.id}/alerts/dismiss`, { endDate: alert.endDate.slice(0, 10) }, 'Đã đánh dấu cảnh báo là đã đọc.')}>Đã đọc</Button>
              </li>
            ))}</ul>
          )}
        </Card>}
        {workbench?.contracts.length === 0 && <EmptyState title="Chưa có hợp đồng" description="Lập bản nháp để bắt đầu kỳ thuê." />}
        {workbench?.contracts.map((contract) => <OwnerContractCard key={contract.id} contract={contract} pending={pending}
          submit={(path, body, success) => save('post', `/${contract.id}/${path}`, body, success)} />)}
      </div>
    </Layout>
  )
}
