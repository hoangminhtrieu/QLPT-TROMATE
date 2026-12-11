import { FormEvent, useCallback, useEffect, useState } from 'react'
import Badge from './Badge'
import Button from './Button'
import Card from './Card'
import ErrorMessage from './ErrorMessage'
import Skeleton from './Skeleton'
import { CheckCircleIcon, ShieldCheckIcon } from './Icons'
import {
  estimatePostTrueRentApi,
  fetchPostTrueRentApi,
  TrueRentEstimateData,
  TrueRentLineItem,
} from '../services/postApi'

interface TrueRentTransparencyPanelProps {
  postId: number
  postTitle: string
  onAskAuthor?: () => void
}

const SOURCE_BADGE: Record<
  TrueRentLineItem['source'],
  { label: string; variant: 'success' | 'cyan' | 'warning' | 'neutral' }
> = {
  POST_DISCLOSED: { label: 'Tin đăng công bố', variant: 'success' },
  HOUSE_CONFIG: { label: 'Bảng giá khu trọ', variant: 'cyan' },
  SEEKER_ASSUMPTION: { label: 'Giả định bạn nhập', variant: 'warning' },
  UNDISCLOSED: { label: 'Chưa cung cấp', variant: 'neutral' },
}

const PRESETS = [
  { label: '1 người tiết kiệm', kwh: 50, m3: 4, occupants: 1 },
  { label: '1 người tiêu chuẩn', kwh: 80, m3: 6, occupants: 1 },
  { label: '2 người / điều hòa nhiều', kwh: 150, m3: 10, occupants: 2 },
]

function loadChecklistState(postId: number): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(`tromate_rentsafe_checklist_${postId}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

function saveChecklistState(postId: number, state: Record<string, boolean>) {
  try {
    window.localStorage.setItem(`tromate_rentsafe_checklist_${postId}`, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export default function TrueRentTransparencyPanel({
  postId,
  postTitle,
  onAskAuthor,
}: TrueRentTransparencyPanelProps) {
  const [data, setData] = useState<TrueRentEstimateData | null>(null)
  const [loading, setLoading] = useState(true)
  const [recalculating, setRecalculating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null)

  const [electricKwh, setElectricKwh] = useState('80')
  const [waterM3, setWaterM3] = useState('6')
  const [occupants, setOccupants] = useState('1')
  const [assumedElectricRate, setAssumedElectricRate] = useState('')
  const [assumedWaterRate, setAssumedWaterRate] = useState('')
  const [assumedDeposit, setAssumedDeposit] = useState('')

  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => loadChecklistState(postId))

  useEffect(() => {
    setCheckedMap(loadChecklistState(postId))
  }, [postId])

  const loadInitial = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchPostTrueRentApi(postId)
      setData(res)
      setElectricKwh(String(res.inputs.electricKwh))
      setWaterM3(String(res.inputs.waterM3))
      setOccupants(String(res.inputs.occupants))
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải bảng tính chi phí minh bạch')
    } finally {
      setLoading(false)
    }
  }, [postId])

  useEffect(() => {
    void loadInitial()
  }, [loadInitial])

  async function runEstimate(nextInputs: {
    kwh: number
    m3: number
    occ: number
    eRate?: number | null
    wRate?: number | null
    dep?: number | null
  }) {
    setRecalculating(true)
    setError(null)
    try {
      const updated = await estimatePostTrueRentApi(postId, {
        electricKwh: nextInputs.kwh,
        waterM3: nextInputs.m3,
        occupants: nextInputs.occ,
        assumedElectricRate: nextInputs.eRate ?? null,
        assumedWaterRate: nextInputs.wRate ?? null,
        assumedDeposit: nextInputs.dep ?? null,
      })
      setData(updated)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tính lại chi phí dự kiến')
    } finally {
      setRecalculating(false)
    }
  }

  function handleSubmitEstimate(e: FormEvent) {
    e.preventDefault()
    void runEstimate({
      kwh: Math.max(0, Number(electricKwh) || 0),
      m3: Math.max(0, Number(waterM3) || 0),
      occ: Math.max(1, Math.round(Number(occupants) || 1)),
      eRate: assumedElectricRate.trim() !== '' ? Math.max(0, Number(assumedElectricRate) || 0) : null,
      wRate: assumedWaterRate.trim() !== '' ? Math.max(0, Number(assumedWaterRate) || 0) : null,
      dep: assumedDeposit.trim() !== '' ? Math.max(0, Number(assumedDeposit) || 0) : null,
    })
  }

  function handlePresetClick(preset: (typeof PRESETS)[number]) {
    setElectricKwh(String(preset.kwh))
    setWaterM3(String(preset.m3))
    setOccupants(String(preset.occupants))
    void runEstimate({
      kwh: preset.kwh,
      m3: preset.m3,
      occ: preset.occupants,
      eRate: assumedElectricRate.trim() !== '' ? Math.max(0, Number(assumedElectricRate) || 0) : null,
      wRate: assumedWaterRate.trim() !== '' ? Math.max(0, Number(assumedWaterRate) || 0) : null,
      dep: assumedDeposit.trim() !== '' ? Math.max(0, Number(assumedDeposit) || 0) : null,
    })
  }

  function toggleChecklistItem(id: string) {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      saveChecklistState(postId, next)
      return next
    })
  }

  function resetChecklist() {
    setCheckedMap({})
    saveChecklistState(postId, {})
  }

  async function handleCopyQuestions() {
    if (!data) return
    const lines = [
      `Chào anh/chị, mình đang quan tâm tin "${postTitle}" trên TrọMate và muốn hỏi rõ thêm các thông tin sau trước khi hẹn xem phòng:`,
      ...data.disclosure.missingItems.map((item, idx) => `${idx + 1}. ${item.questionToAsk}`),
    ]
    const text = lines.join('\n')
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      }
      setCopiedNotice('Đã sao chép danh sách câu hỏi. Bạn có thể dán trực tiếp vào khung nhắn tin với người đăng.')
    } catch {
      setCopiedNotice('Đã chuẩn bị danh sách câu hỏi bên dưới để bạn gửi cho người đăng.')
    }
  }

  if (loading) {
    return (
      <Card>
        <div className="space-y-3">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </Card>
    )
  }

  if (!data) {
    return error ? <ErrorMessage message={error} onRetry={() => void loadInitial()} /> : null
  }

  const isPerPersonWater = data.configuredRates.waterBillingMode === 'PER_PERSON'
  const checkedCount = data.preDepositChecklist.filter((item) => Boolean(checkedMap[item.id])).length
  const totalChecklist = data.preDepositChecklist.length
  const allChecked = checkedCount === totalChecklist

  return (
    <div id="truerent-panel" className="space-y-6">
      {/* Contract ↔ Post synchronization banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
          data.contractSync.isAvailableToRent
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
            : 'bg-amber-50 border-amber-200 text-amber-950'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <ShieldCheckIcon className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
              Trạng thái phòng & đồng bộ hợp đồng
            </p>
            <p className="text-sm font-medium">{data.contractSync.summaryLabel}</p>
          </div>
        </div>
        <Badge
          label={data.contractSync.isAvailableToRent ? 'Còn trống · Sẵn sàng thuê' : 'Không còn trống'}
          variant={data.contractSync.isAvailableToRent ? 'success' : 'warning'}
        />
      </div>

      {/* 1. TrueRent Cost Estimator: Expected usage + First-month vs Recurring totals */}
      <Card>
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <Badge label="TrọMate TrueRent" variant="cyan" />
                <Badge label="Chi phí ước tính · Không phải hóa đơn" variant="warning" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Tính tổng chi phí tháng đầu & chi phí định kỳ hàng tháng
              </h2>
              <p className="text-xs text-slate-600 mt-1">{data.disclaimer}</p>
            </div>
          </div>

          {error && <ErrorMessage message={error} />}

          {/* Quick Usage Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Mức dùng tham khảo:</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className="rounded-full border border-slate-200 bg-slate-50 hover:bg-cyan-50 hover:border-cyan-300 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors"
              >
                {preset.label} ({preset.kwh} kWh · {preset.m3} m³)
              </button>
            ))}
          </div>

          {/* Usage & Optional Assumption Form */}
          <form onSubmit={handleSubmitEstimate} className="space-y-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="truerent-kwh" className="label">
                  Điện dự kiến / tháng (kWh)
                </label>
                <input
                  id="truerent-kwh"
                  type="number"
                  min={0}
                  max={10000}
                  step="0.5"
                  value={electricKwh}
                  onChange={(e) => setElectricKwh(e.target.value)}
                  className="input-field bg-white font-semibold"
                />
              </div>

              <div>
                <label htmlFor="truerent-water" className="label">
                  {isPerPersonWater ? 'Nước (tính theo đầu người)' : 'Nước dự kiến / tháng (m³)'}
                </label>
                <input
                  id="truerent-water"
                  type="number"
                  min={0}
                  max={1000}
                  step="0.5"
                  disabled={isPerPersonWater}
                  value={waterM3}
                  onChange={(e) => setWaterM3(e.target.value)}
                  className="input-field bg-white font-semibold disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="truerent-occupants" className="label">
                  Số người dự kiến ở
                </label>
                <input
                  id="truerent-occupants"
                  type="number"
                  min={1}
                  max={20}
                  step={1}
                  value={occupants}
                  onChange={(e) => setOccupants(e.target.value)}
                  className="input-field bg-white font-semibold"
                />
              </div>
            </div>

            {(data.configuredRates.electricRate === null ||
              data.configuredRates.waterRate === null ||
              data.configuredRates.depositAmount === null) && (
              <div className="pt-2 border-t border-slate-200/80 space-y-2">
                <p className="text-xs font-semibold text-amber-900">
                  Nhập giả định tạm tính cho khoản chủ trọ chưa công bố (tùy chọn):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {data.configuredRates.electricRate === null && (
                    <div>
                      <label htmlFor="truerent-assumed-electric" className="label">
                        Giá điện giả định (đ/kWh)
                      </label>
                      <input
                        id="truerent-assumed-electric"
                        type="number"
                        min={0}
                        max={1000000}
                        placeholder="VD: 3500"
                        value={assumedElectricRate}
                        onChange={(e) => setAssumedElectricRate(e.target.value)}
                        className="input-field bg-white text-sm"
                      />
                    </div>
                  )}
                  {data.configuredRates.waterRate === null && (
                    <div>
                      <label htmlFor="truerent-assumed-water" className="label">
                        Giá nước giả định (đ/m³)
                      </label>
                      <input
                        id="truerent-assumed-water"
                        type="number"
                        min={0}
                        max={1000000}
                        placeholder="VD: 15000"
                        value={assumedWaterRate}
                        onChange={(e) => setAssumedWaterRate(e.target.value)}
                        className="input-field bg-white text-sm"
                      />
                    </div>
                  )}
                  {data.configuredRates.depositAmount === null && (
                    <div>
                      <label htmlFor="truerent-assumed-deposit" className="label">
                        Tiền đặt cọc giả định (đ)
                      </label>
                      <input
                        id="truerent-assumed-deposit"
                        type="number"
                        min={0}
                        max={1000000000}
                        placeholder="VD: 1 tháng tiền phòng"
                        value={assumedDeposit}
                        onChange={(e) => setAssumedDeposit(e.target.value)}
                        className="input-field bg-white text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={recalculating}>
                Cập nhật bảng tính TrueRent
              </Button>
            </div>
          </form>

          {/* Side-by-side Totals: Recurring Monthly vs First Month Move-in */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#0F2942] text-white p-5 space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Chi phí định kỳ hàng tháng
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-white" data-testid="truerent-recurring-total">
                {data.totals.recurringMonthlyTotal.toLocaleString('vi-VN')} đ
              </p>
              <p className="text-xs text-slate-300">
                Gồm tiền phòng + điện, nước dự kiến + phí dịch vụ định kỳ mỗi tháng.
              </p>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-cyan-900 to-[#0F2942] text-white p-5 space-y-1.5 border border-cyan-400/30">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Tổng tiền cần chuẩn bị tháng đầu
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-white" data-testid="truerent-first-month-total">
                {data.totals.firstMonthTotal.toLocaleString('vi-VN')} đ
              </p>
              <p className="text-xs text-slate-200">
                Gồm chi phí định kỳ tháng đầu ({data.totals.recurringMonthlyTotal.toLocaleString('vi-VN')} đ) + tiền đặt cọc ban đầu ({data.totals.moveInOneTimeTotal.toLocaleString('vi-VN')} đ).
              </p>
            </div>
          </div>

          {/* Line-by-line transparent breakdown */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-3">Khoản mục</th>
                  <th className="py-2.5 px-3">Công thức ước tính</th>
                  <th className="py-2.5 px-3">Nguồn dữ liệu</th>
                  <th className="py-2.5 px-3 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recurringLines.map((line, idx) => {
                  const badge = SOURCE_BADGE[line.source]
                  return (
                    <tr key={`${line.code}-${idx}`}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{line.label}</td>
                      <td className="py-2.5 px-3 text-slate-600">{line.formula}</td>
                      <td className="py-2.5 px-3">
                        <Badge label={badge.label} variant={badge.variant} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                        {line.amount.toLocaleString('vi-VN')} đ
                      </td>
                    </tr>
                  )
                })}
                <tr className="bg-amber-50/50">
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{data.depositLine.label} (1 lần)</td>
                  <td className="py-2.5 px-3 text-slate-600">{data.depositLine.formula}</td>
                  <td className="py-2.5 px-3">
                    <Badge
                      label={SOURCE_BADGE[data.depositLine.source].label}
                      variant={SOURCE_BADGE[data.depositLine.source].variant}
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-amber-900 whitespace-nowrap">
                    {data.depositLine.amount.toLocaleString('vi-VN')} đ
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Assumptions & Warnings */}
          {(data.assumptions.length > 0 || data.warnings.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {data.assumptions.length > 0 && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <p className="font-bold text-slate-800">Giả định đang áp dụng:</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {data.assumptions.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {data.warnings.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5">
                  <p className="font-bold text-amber-900">Lưu ý về dữ liệu chưa công bố:</p>
                  <ul className="list-disc pl-4 space-y-1 text-amber-800">
                    {data.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* 2. Undisclosed Terms & Costs Audit */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Điều khoản & chi phí chưa được cung cấp ({data.disclosure.missingCount} mục)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Đã công bố {data.disclosure.providedCount}/{data.disclosure.totalChecked} hạng mục ({data.disclosure.completenessPercent}%). Hãy hỏi rõ các mục còn thiếu trước khi đặt cọc.
              </p>
            </div>
            <Badge
              label={
                data.disclosure.missingCount === 0
                  ? 'Công bố đầy đủ 100%'
                  : `Còn ${data.disclosure.missingCount} mục cần hỏi rõ`
              }
              variant={data.disclosure.missingCount === 0 ? 'success' : 'warning'}
            />
          </div>

          {copiedNotice && (
            <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              {copiedNotice}
            </div>
          )}

          {data.disclosure.missingItems.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 font-medium flex items-center gap-2">
              <CheckCircleIcon className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>Tin đăng và khu trọ liên kết đã công bố đầy đủ cả 8 nhóm chi phí & điều khoản thuê cốt lõi.</span>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.disclosure.missingItems.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-amber-950">{item.label}</span>
                      <Badge
                        label={item.category === 'COST' ? 'Chi phí chưa rõ' : 'Điều khoản chưa rõ'}
                        variant="warning"
                      />
                    </div>
                    <p className="text-amber-900">{item.impact}</p>
                    <p className="text-slate-700 bg-white/80 rounded-lg px-2.5 py-1.5 border border-amber-100">
                      <strong>Gợi ý hỏi:</strong> “{item.questionToAsk}”
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyQuestions()}>
                  Sao chép câu hỏi các mục còn thiếu
                </Button>
                {onAskAuthor && (
                  <Button type="button" size="sm" onClick={onAskAuthor}>
                    Nhắn tin hỏi người đăng ngay
                  </Button>
                )}
              </div>
            </div>
          )}

          {data.disclosure.providedItems.length > 0 && (
            <details className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs">
              <summary className="cursor-pointer font-semibold text-slate-800">
                Xem {data.disclosure.providedItems.length} hạng mục đã được công bố rõ ràng
              </summary>
              <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {data.disclosure.providedItems.map((item) => (
                  <li key={item.key} className="rounded-lg bg-white border border-slate-200 p-2.5 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{item.label}</p>
                      <p className="text-emerald-800 font-medium mt-0.5">{item.valueText}</p>
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">{item.sourceLabel}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </Card>

      {/* 3. RentSafe Pre-Deposit Interactive Checklist */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Checklist kiểm tra an toàn trước khi đặt cọc
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Đánh dấu từng bước khi đi xem phòng thực tế để bảo vệ quyền lợi trước khi chuyển tiền cọc.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                label={`Đã kiểm tra ${checkedCount}/${totalChecklist}`}
                variant={allChecked ? 'success' : 'warning'}
              />
              {checkedCount > 0 && (
                <Button type="button" variant="secondary" size="sm" onClick={resetChecklist}>
                  Đặt lại
                </Button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${allChecked ? 'bg-emerald-600' : 'bg-cyan-600'}`}
              style={{ width: `${Math.round((checkedCount / Math.max(1, totalChecklist)) * 100)}%` }}
            />
          </div>

          <ul className="space-y-2.5">
            {data.preDepositChecklist.map((item) => {
              const isChecked = Boolean(checkedMap[item.id])
              return (
                <li
                  key={item.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isChecked
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : item.needsExtraAttention
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleChecklistItem(item.id)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0F2942] focus:ring-cyan-500"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm font-semibold ${isChecked ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                          {item.title}
                        </span>
                        {item.needsExtraAttention && !isChecked && (
                          <Badge label="Cần lưu ý cho tin này" variant="warning" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600">{item.guidance}</p>
                    </div>
                  </label>
                </li>
              )
            })}
          </ul>

          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium ${
              allChecked
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : 'bg-slate-100 border border-slate-200 text-slate-700'
            }`}
          >
            {allChecked
              ? 'Bạn đã kiểm tra đủ 6/6 bước cơ bản. Khi ký hợp đồng, hãy yêu cầu chủ trọ lập hợp đồng trên TrọMate để theo dõi chỉ số điện nước và hóa đơn minh bạch hàng tháng.'
              : 'Nguyên tắc an toàn: Không chuyển tiền giữ chỗ hoặc đặt cọc khi chưa hoàn thành các bước kiểm tra trực tiếp ở trên.'}
          </div>
        </div>
      </Card>
    </div>
  )
}
