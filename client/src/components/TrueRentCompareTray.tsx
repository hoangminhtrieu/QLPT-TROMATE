import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from './Badge'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import ModalDialog from './ModalDialog'
import Skeleton from './Skeleton'
import { ReceiptIcon, ShieldCheckIcon } from './Icons'
import { MAX_COMPARE_ROOMS, useCompareRooms } from '../services/compareStore'
import { comparePostsTrueRentApi, TrueRentComparisonResponse } from '../services/postApi'

function fmtVnd(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'Chưa công bố'
  return `${Math.round(n).toLocaleString('vi-VN')} đ`
}

export default function TrueRentCompareTray() {
  const { items, remove, clear, limitNotice, clearLimitNotice } = useCompareRooms()
  const [modalOpen, setModalOpen] = useState(false)

  // Shared usage assumptions for apples-to-apples comparison
  const [electricKwh, setElectricKwh] = useState('80')
  const [waterM3, setWaterM3] = useState('6')
  const [occupants, setOccupants] = useState('1')
  const [assumedElectricRate, setAssumedElectricRate] = useState('3800')
  const [assumedWaterRate, setAssumedWaterRate] = useState('18000')

  const [comparison, setComparison] = useState<TrueRentComparisonResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const runCompare = useCallback(
    async (ids: number[], overrides?: { kwh?: number; m3?: number; occ?: number }) => {
      if (ids.length === 0) {
        setComparison(null)
        return
      }
      setLoading(true)
      setError(null)
      try {
        const res = await comparePostsTrueRentApi({
          postIds: ids,
          electricKwh: overrides?.kwh ?? (Number(electricKwh) || 80),
          waterM3: overrides?.m3 ?? (Number(waterM3) || 6),
          occupants: overrides?.occ ?? (Number(occupants) || 1),
          assumedElectricRate: assumedElectricRate ? Number(assumedElectricRate) : null,
          assumedWaterRate: assumedWaterRate ? Number(assumedWaterRate) : null,
        })
        setComparison(res)
      } catch (err: any) {
        setError(err?.response?.data?.error?.message || 'Không thể tải bảng so sánh chi phí TrueRent')
      } finally {
        setLoading(false)
      }
    },
    [electricKwh, waterM3, occupants, assumedElectricRate, assumedWaterRate]
  )

  useEffect(() => {
    if (modalOpen && items.length > 0) {
      void runCompare(items.map((i) => i.id))
    }
    if (items.length === 0 && modalOpen) {
      setModalOpen(false)
    }
  }, [modalOpen, items, runCompare])

  function applyPreset(kwh: number, m3: number, occ: number) {
    setElectricKwh(String(kwh))
    setWaterM3(String(m3))
    setOccupants(String(occ))
    void runCompare(
      items.map((i) => i.id),
      { kwh, m3, occ }
    )
  }

  function handleRecalculate(e: FormEvent) {
    e.preventDefault()
    void runCompare(items.map((i) => i.id))
  }

  if (items.length === 0 && !limitNotice) return null

  return (
    <>
      {/* Floating Sticky Comparison Tray */}
      <div
        role="region"
        aria-label="Thanh so sánh chi phí TrueRent"
        data-testid="truerent-compare-tray"
        className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-4xl z-40 rounded-2xl bg-[#091A2B]/95 backdrop-blur-md text-white border border-cyan-400/30 shadow-2xl p-3 sm:px-5 sm:py-3.5"
      >
        {limitNotice && (
          <div
            role="alert"
            className="mb-2.5 rounded-xl bg-amber-400/20 border border-amber-300/50 px-3 py-2 text-xs text-amber-100 flex items-center justify-between gap-2"
          >
            <span>{limitNotice}</span>
            <button
              type="button"
              onClick={clearLimitNotice}
              className="text-[11px] font-bold text-amber-200 hover:underline shrink-0"
            >
              Đã hiểu
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-cyan-300 shrink-0">
              <ReceiptIcon className="w-4 h-4" />
              <span>
                So sánh TrueRent ({items.length}/{MAX_COMPARE_ROOMS})
              </span>
            </span>

            {items.map((it) => (
              <div
                key={it.id}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1 text-xs shrink-0 max-w-[200px]"
              >
                <img src={it.coverUrl} alt="" className="w-6 h-6 rounded-md object-cover shrink-0" />
                <span className="truncate font-semibold">{it.title}</span>
                <button
                  type="button"
                  onClick={() => remove(it.id)}
                  aria-label={`Bỏ phòng ${it.title} khỏi so sánh`}
                  className="text-slate-300 hover:text-rose-300 font-bold"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={clear}
              className="text-xs font-semibold text-slate-300 hover:text-white px-2 py-1.5"
            >
              Xóa chọn
            </button>
            <Button
              size="sm"
              onClick={() => setModalOpen(true)}
              disabled={items.length === 0}
              className="!bg-cyan-400 hover:!bg-cyan-300 !text-[#091A2B] font-extrabold"
            >
              Mở bảng so sánh ({items.length}/{MAX_COMPARE_ROOMS})
            </Button>
          </div>
        </div>
      </div>

      {/* US-125: Full Side-by-Side TrueRent Comparison Modal */}
      <ModalDialog
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`So sánh tổng chi phí TrueRent (${items.length}/${MAX_COMPARE_ROOMS} phòng)`}
        description="Tất cả phòng được tính trên cùng một mức sử dụng điện, nước và số người ở bằng công thức Decimal chuẩn của TrọMate."
        width={1040}
      >
        <div className="max-h-[78vh] overflow-y-auto space-y-4 pr-1" data-testid="truerent-compare-modal">
          {/* Shared Usage Profile Form */}
          <form
            onSubmit={handleRecalculate}
            className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F2942]">
                Mức sử dụng chung để so sánh công bằng:
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset(50, 4, 1)}
                  className="rounded-lg border border-slate-200 bg-white hover:border-cyan-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                >
                  1 người tiết kiệm (50 kWh · 4 m³)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(80, 6, 1)}
                  className="rounded-lg border border-cyan-300 bg-cyan-50 px-2.5 py-1 text-[11px] font-bold text-cyan-900"
                >
                  Phổ biến (80 kWh · 6 m³)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(150, 10, 2)}
                  className="rounded-lg border border-slate-200 bg-white hover:border-cyan-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                >
                  2 người ở ghép (150 kWh · 10 m³)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
              <div>
                <label htmlFor="cmp-kwh" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Điện (kWh/tháng)
                </label>
                <input
                  id="cmp-kwh"
                  type="number"
                  min={0}
                  max={10000}
                  value={electricKwh}
                  onChange={(e) => setElectricKwh(e.target.value)}
                  className="input-field text-xs py-1.5"
                />
              </div>
              <div>
                <label htmlFor="cmp-m3" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nước (m³/tháng)
                </label>
                <input
                  id="cmp-m3"
                  type="number"
                  min={0}
                  max={1000}
                  value={waterM3}
                  onChange={(e) => setWaterM3(e.target.value)}
                  className="input-field text-xs py-1.5"
                />
              </div>
              <div>
                <label htmlFor="cmp-occ" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Số người ở
                </label>
                <input
                  id="cmp-occ"
                  type="number"
                  min={1}
                  max={20}
                  value={occupants}
                  onChange={(e) => setOccupants(e.target.value)}
                  className="input-field text-xs py-1.5"
                />
              </div>
              <div>
                <label htmlFor="cmp-erate" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Giá điện giả định*
                </label>
                <input
                  id="cmp-erate"
                  type="number"
                  min={0}
                  value={assumedElectricRate}
                  onChange={(e) => setAssumedElectricRate(e.target.value)}
                  className="input-field text-xs py-1.5"
                />
              </div>
              <div>
                <label htmlFor="cmp-wrate" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Giá nước giả định*
                </label>
                <input
                  id="cmp-wrate"
                  type="number"
                  min={0}
                  value={assumedWaterRate}
                  onChange={(e) => setAssumedWaterRate(e.target.value)}
                  className="input-field text-xs py-1.5"
                />
              </div>
              <div>
                <Button type="submit" size="sm" className="w-full">
                  Tính lại
                </Button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              *Giá giả định chỉ áp dụng cho phòng chưa công bố biểu giá điện/nước khu trọ để tránh so sánh lệch về 0 đ.
            </p>
          </form>

          {error && <ErrorMessage message={error} />}

          {loading || !comparison ? (
            <div className="space-y-2">
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[640px] text-xs sm:text-sm border-collapse bg-white">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="p-3 text-left font-bold text-slate-700 w-44">Hạng mục so sánh</th>
                      {comparison.rooms.map((rm) => (
                        <th key={rm.postId} className="p-3 text-left align-top border-l border-slate-200 min-w-[200px]">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <img
                                src={rm.coverUrl}
                                alt={rm.title}
                                className="w-14 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                              <button
                                type="button"
                                onClick={() => remove(rm.postId)}
                                className="text-[11px] text-rose-600 hover:underline font-semibold"
                              >
                                Bỏ phòng
                              </button>
                            </div>
                            <Link
                              to={`/posts/${rm.postId}`}
                              onClick={() => setModalOpen(false)}
                              className="block font-bold text-slate-900 hover:text-cyan-700 line-clamp-2"
                            >
                              {rm.title}
                            </Link>
                            <p className="text-[11px] font-normal text-slate-500 line-clamp-1">{rm.location}</p>
                            <div className="flex flex-wrap gap-1">
                              {rm.isDemo && <Badge label="DEMO" variant="warning" />}
                              <Badge
                                label={rm.trustSummary?.badgeLabel || 'Chưa có nhãn xác minh'}
                                variant={rm.trustSummary?.hasVerifiedBadge ? 'success' : 'neutral'}
                              />
                            </div>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-3 font-semibold text-slate-700">Tiền thuê cố định / tháng</td>
                      {comparison.rooms.map((rm) => (
                        <td key={rm.postId} className="p-3 border-l border-slate-100 font-bold text-slate-900">
                          {fmtVnd(rm.costs.monthlyRent)}
                          <span className="block text-[11px] font-normal text-slate-500">
                            {rm.area ? `${rm.area} m² · ` : ''}
                            {rm.roomType}
                          </span>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3 font-semibold text-slate-700">
                        Tiền điện ({comparison.sharedInputs.electricKwh} kWh)
                      </td>
                      {comparison.rooms.map((rm) => (
                        <td key={rm.postId} className="p-3 border-l border-slate-100">
                          <span className="font-bold text-slate-900">{fmtVnd(rm.costs.electricAmount)}</span>
                          <span className="block text-[11px] text-slate-500">{rm.costs.electricFormula}</span>
                          {rm.costs.electricSource === 'SEEKER_ASSUMPTION' && (
                            <span className="text-[10px] text-amber-700 font-semibold">Tạm tính theo giá giả định</span>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3 font-semibold text-slate-700">
                        Tiền nước ({comparison.sharedInputs.waterM3} m³ / {comparison.sharedInputs.occupants} người)
                      </td>
                      {comparison.rooms.map((rm) => (
                        <td key={rm.postId} className="p-3 border-l border-slate-100">
                          <span className="font-bold text-slate-900">{fmtVnd(rm.costs.waterAmount)}</span>
                          <span className="block text-[11px] text-slate-500">{rm.costs.waterFormula}</span>
                          {rm.costs.waterSource === 'SEEKER_ASSUMPTION' && (
                            <span className="text-[10px] text-amber-700 font-semibold">Tạm tính theo giá giả định</span>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3 font-semibold text-slate-700">Phụ phí & Dịch vụ định kỳ</td>
                      {comparison.rooms.map((rm) => (
                        <td key={rm.postId} className="p-3 border-l border-slate-100">
                          <span className="font-bold text-slate-900">{fmtVnd(rm.costs.serviceFeesTotal)}</span>
                          {rm.costs.serviceLines.length > 0 ? (
                            <ul className="mt-1 space-y-0.5 text-[11px] text-slate-500">
                              {rm.costs.serviceLines.map((s) => (
                                <li key={s.label}>
                                  • {s.label.replace('Phí dịch vụ: ', '')}: {fmtVnd(s.amount)}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="block text-[11px] text-slate-400">Chưa công bố phí dịch vụ riêng</span>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr className="bg-cyan-50/60">
                      <td className="p-3 font-extrabold text-[#0F2942]">Tổng chi phí định kỳ / tháng</td>
                      {comparison.rooms.map((rm) => {
                        const isBest =
                          comparison.rooms.length > 1 &&
                          comparison.highlights.lowestRecurringPostId === rm.postId
                        return (
                          <td key={rm.postId} className="p-3 border-l border-cyan-100">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-base font-extrabold text-[#0F2942]">
                                {fmtVnd(rm.costs.recurringMonthlyTotal)}
                              </span>
                              {isBest && <Badge label="Định kỳ thấp nhất" variant="success" />}
                            </div>
                          </td>
                        )
                      })}
                    </tr>

                    <tr>
                      <td className="p-3 font-semibold text-slate-700">Tiền đặt cọc ban đầu</td>
                      {comparison.rooms.map((rm) => (
                        <td key={rm.postId} className="p-3 border-l border-slate-100">
                          <span className="font-bold text-slate-900">
                            {rm.costs.depositSource === 'UNDISCLOSED'
                              ? 'Chưa công bố'
                              : fmtVnd(rm.costs.depositAmount)}
                          </span>
                          <span className="block text-[11px] text-slate-500">{rm.costs.depositFormula}</span>
                        </td>
                      ))}
                    </tr>

                    <tr className="bg-[#0F2942]/5">
                      <td className="p-3 font-extrabold text-[#0F2942]">Tổng tiền chuẩn bị tháng đầu</td>
                      {comparison.rooms.map((rm) => {
                        const isBestFirst =
                          comparison.rooms.length > 1 &&
                          comparison.highlights.lowestFirstMonthPostId === rm.postId
                        return (
                          <td key={rm.postId} className="p-3 border-l border-slate-200">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-base font-extrabold text-[#0F2942]">
                                {fmtVnd(rm.costs.firstMonthTotal)}
                              </span>
                              {isBestFirst && <Badge label="Tháng đầu thấp nhất" variant="cyan" />}
                            </div>
                            <span className="block text-[11px] text-slate-500">
                              {rm.costs.depositSource === 'UNDISCLOSED'
                                ? 'Chưa cộng tiền cọc (chủ tin chưa công bố)'
                                : 'Định kỳ tháng 1 + Tiền cọc'}
                            </span>
                          </td>
                        )
                      })}
                    </tr>

                    <tr>
                      <td className="p-3 font-semibold text-slate-700">Điều kiện thuê</td>
                      {comparison.rooms.map((rm) => (
                        <td key={rm.postId} className="p-3 border-l border-slate-100 text-xs space-y-1 text-slate-700">
                          <p>
                            Kỳ hạn tối thiểu:{' '}
                            <strong>
                              {rm.leaseTerms.minLeaseMonths ? `${rm.leaseTerms.minLeaseMonths} tháng` : 'Chưa công bố'}
                            </strong>
                          </p>
                          <p>
                            Báo trước khi trả:{' '}
                            <strong>
                              {rm.leaseTerms.noticeDays !== null ? `${rm.leaseTerms.noticeDays} ngày` : 'Chưa công bố'}
                            </strong>
                          </p>
                          <p>
                            Sức chứa tối đa:{' '}
                            <strong>
                              {rm.leaseTerms.roomCapacity ? `${rm.leaseTerms.roomCapacity} người` : 'Trao đổi trực tiếp'}
                            </strong>
                          </p>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3 font-semibold text-slate-700">Độ minh bạch & Khoản chưa công bố</td>
                      {comparison.rooms.map((rm) => (
                        <td key={rm.postId} className="p-3 border-l border-slate-100 text-xs space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-slate-900">
                            <ShieldCheckIcon className="w-3.5 h-3.5 text-cyan-700" />
                            <span>
                              Công bố {rm.disclosure.providedCount}/
                              {rm.disclosure.providedCount + rm.disclosure.missingCount} mục (
                              {rm.disclosure.completenessPercent}%)
                            </span>
                          </div>
                          {rm.disclosure.missingLabels.length > 0 ? (
                            <p className="text-[11px] text-amber-800">
                              Cần hỏi thêm: {rm.disclosure.missingLabels.slice(0, 3).join(', ')}
                              {rm.disclosure.missingLabels.length > 3
                                ? ` (+${rm.disclosure.missingLabels.length - 3})`
                                : ''}
                            </p>
                          ) : (
                            <p className="text-[11px] text-emerald-700 font-semibold">Đã công bố đủ 100% chi phí & điều khoản</p>
                          )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">{comparison.disclaimer}</p>
            </>
          )}
        </div>
      </ModalDialog>
    </>
  )
}
