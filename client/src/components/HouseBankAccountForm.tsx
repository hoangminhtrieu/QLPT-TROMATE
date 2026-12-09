import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import Button from './Button'
import ErrorMessage from './ErrorMessage'

type BankAccount = { bankCode: string; bankAccountNo: string }
type FieldErrors = Partial<Record<keyof BankAccount, string>>

interface Props {
  houseId: number
  houseName: string
  onClose: () => void
}

export default function HouseBankAccountForm({ houseId, houseName, onClose }: Props) {
  const url = '/api/v1/houses/' + houseId + '/bank-account'
  const [draft, setDraft] = useState<BankAccount>({ bankCode: '', bankAccountNo: '' })
  const [confirmation, setConfirmation] = useState<BankAccount | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoadState('loading')
    void axios.get<{ data: { bankCode: string | null; bankAccountNo: string | null } }>(
      url, { signal: controller.signal },
    ).then(({ data: { data } }) => {
      if (controller.signal.aborted) return
      setDraft({ bankCode: data.bankCode ?? '', bankAccountNo: data.bankAccountNo ?? '' })
      setLoadState('ready')
    }).catch(() => {
      if (!controller.signal.aborted) setLoadState('failed')
    })
    return () => controller.abort()
  }, [attempt, url])

  const review = (event: FormEvent) => {
    event.preventDefault()
    const account = { bankCode: draft.bankCode.trim(), bankAccountNo: draft.bankAccountNo.trim() }
    const issues: FieldErrors = {}
    if (!/^\d{6}$/.test(account.bankCode)) issues.bankCode = 'Mã BIN phải gồm 6 chữ số'
    if (!/^\d{6,19}$/.test(account.bankAccountNo)) {
      issues.bankAccountNo = 'Số tài khoản phải gồm 6 đến 19 chữ số'
    }
    setSaved(false)
    setErrors(issues)
    if (!issues.bankCode && !issues.bankAccountNo) setConfirmation(account)
  }

  const save = async () => {
    if (!confirmation || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      const { data } = await axios.put<{ data: BankAccount }>(url, confirmation)
      setDraft(data.data)
      setSaved(true)
      setConfirmation(null)
    } catch (error) {
      setSaveError(axios.isAxiosError(error) && error.response?.status === 404
        ? 'Không tìm thấy khu trọ. Vui lòng tải lại danh sách.'
        : 'Không thể lưu tài khoản ngân hàng. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mt-3 space-y-3 border-t pt-3" aria-label={'Tài khoản ngân hàng của ' + houseName}>
      <h4 className="font-semibold">Tài khoản ngân hàng</h4>
      {loadState === 'loading' && <p role="status">Đang tải thông tin tài khoản…</p>}
      {loadState === 'failed' && (
        <ErrorMessage message="Không thể tải thông tin tài khoản ngân hàng." onRetry={() => setAttempt(attempt + 1)} />
      )}
      {loadState !== 'ready' && <Button variant="secondary" onClick={onClose}>Đóng</Button>}

      {loadState === 'ready' && (confirmation ? (
        <div className="space-y-3" role="group" aria-label="Xác nhận thông tin ngân hàng">
          <p className="text-sm">Kiểm tra mã ngân hàng và số tài khoản trước khi lưu.</p>
          <dl className="space-y-1 text-sm">
            <div><dt className="inline font-medium">Mã BIN </dt><dd className="inline">{confirmation.bankCode}</dd></div>
            <div><dt className="inline font-medium">Số tài khoản </dt><dd className="inline">{confirmation.bankAccountNo}</dd></div>
          </dl>
          {saveError && <ErrorMessage message={saveError} />}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => { setConfirmation(null); setSaveError(null) }}
            >
              Quay lại sửa
            </Button>
            <Button loading={saving} onClick={() => void save()}>Xác nhận lưu</Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={review} className="space-y-3">
          {saved && <p className="text-sm text-success-700" role="status">Đã lưu tài khoản ngân hàng.</p>}
          <label className="block text-sm font-medium">
            Mã ngân hàng (BIN)
            <input
              value={draft.bankCode}
              inputMode="numeric"
              autoComplete="off"
              required
              aria-invalid={Boolean(errors.bankCode)}
              aria-describedby={errors.bankCode ? 'house-bank-code-error' : 'house-bank-code-hint'}
              className="mt-1 block w-full rounded-lg border px-3 py-2"
              onChange={(event) => {
                setDraft({ ...draft, bankCode: event.target.value })
                setSaved(false)
              }}
            />
          </label>
          {errors.bankCode
            ? <p id="house-bank-code-error" className="text-sm text-red-700" role="alert">{errors.bankCode}</p>
            : <p id="house-bank-code-hint" className="text-xs text-gray-600">Nhập mã BIN 6 chữ số của ngân hàng.</p>}
          <label className="block text-sm font-medium">
            Số tài khoản
            <input
              value={draft.bankAccountNo}
              inputMode="numeric"
              autoComplete="off"
              required
              aria-invalid={Boolean(errors.bankAccountNo)}
              aria-describedby={errors.bankAccountNo && 'house-bank-number-error'}
              className="mt-1 block w-full rounded-lg border px-3 py-2"
              onChange={(event) => {
                setDraft({ ...draft, bankAccountNo: event.target.value })
                setSaved(false)
              }}
            />
          </label>
          {errors.bankAccountNo && (
            <p id="house-bank-number-error" className="text-sm text-red-700" role="alert">{errors.bankAccountNo}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Đóng</Button>
            <Button type="submit">Kiểm tra trước khi lưu</Button>
          </div>
        </form>
      ))}
    </section>
  )
}
