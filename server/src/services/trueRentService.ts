import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { isDemoModeEnabled } from '../utils/demoMode.js'
import { dec, lineAmount, plainMoney, roundQuantity, roundVnd, sumMoney } from '../utils/money.js'
import { PostActor, PostServiceError } from './postService.js'
import { buildBatchTrustSummaries } from './trustPassportService.js'

export interface TrueRentEstimateInput {
  electricKwh?: number | string
  waterM3?: number | string
  occupants?: number | string
  assumedElectricRate?: number | string | null
  assumedWaterRate?: number | string | null
  assumedDeposit?: number | string | null
}

export type CostDataSource = 'POST_DISCLOSED' | 'HOUSE_CONFIG' | 'SEEKER_ASSUMPTION' | 'UNDISCLOSED'

export interface TrueRentLine {
  code: 'RENT' | 'ELECTRIC' | 'WATER' | 'SERVICE' | 'DEPOSIT'
  scope: 'RECURRING' | 'ONE_TIME_MOVE_IN'
  label: string
  formula: string
  quantity: Prisma.Decimal
  unit: string
  unitPrice: Prisma.Decimal
  amount: Prisma.Decimal
  source: CostDataSource
  sourceLabel: string
}

export interface DisclosureProvidedItem {
  key: string
  label: string
  category: 'COST' | 'TERM'
  valueText: string
  sourceLabel: string
}

export interface DisclosureMissingItem {
  key: string
  label: string
  category: 'COST' | 'TERM'
  impact: string
  questionToAsk: string
}

export interface PreDepositChecklistItem {
  id: string
  title: string
  guidance: string
  priority: 'CRITICAL' | 'RECOMMENDED'
  linkedMissingKeys: string[]
  needsExtraAttention: boolean
}

function parseNonNegNumber(raw: unknown, fallback: number, max: number, fieldLabel: string): number {
  if (raw === undefined || raw === null || raw === '') return fallback
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new PostServiceError(400, 'INVALID_TRUERENT_INPUT', `${fieldLabel} phải nằm trong khoảng 0 đến ${max.toLocaleString('vi-VN')}`)
  }
  return n
}

function parsePositiveInt(raw: unknown, fallback: number, max: number, fieldLabel: string): number {
  if (raw === undefined || raw === null || raw === '') return fallback
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new PostServiceError(400, 'INVALID_TRUERENT_INPUT', `${fieldLabel} phải là số nguyên từ 1 đến ${max}`)
  }
  return n
}

function parseOptionalAssumption(raw: unknown, max: number, fieldLabel: string): number | null {
  if (raw === undefined || raw === null || raw === '') return null
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new PostServiceError(400, 'INVALID_TRUERENT_INPUT', `${fieldLabel} phải từ 0 đến ${max.toLocaleString('vi-VN')}`)
  }
  return n
}

function fmtVnd(value: Prisma.Decimal | number): string {
  const num = Prisma.Decimal.isDecimal(value) ? value.toNumber() : value
  return `${Math.round(num).toLocaleString('vi-VN')} đ`
}

/**
 * US-123, US-124, US-127, US-129 & US-130:
 * Transparent TrueRent cost estimator + undisclosed cost/term detector + pre-deposit checklist + contract-sync badge.
 * - Strictly read-only: NEVER creates or modifies Invoices, Payments, or Contracts.
 * - Strictly public-safe: NEVER exposes tenant PII, active contract details, bank account numbers, or historical meter readings.
 * - Uses Prisma.Decimal (ROUND_HALF_UP per line, exact sum of rounded lines) aligned with Sprint 07 billing rules.
 */
export async function estimatePostTrueRent(
  postId: number,
  input: TrueRentEstimateInput = {},
  viewer?: PostActor
) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      roomId: true,
      type: true,
      isDemo: true,
      title: true,
      status: true,
      moderationStatus: true,
      price: true,
      depositAmount: true,
      minLeaseMonths: true,
      noticeDays: true,
      area: true,
      room: {
        select: {
          id: true,
          roomNumber: true,
          status: true,
          isHidden: true,
          monthlyRent: true,
          area: true,
          capacity: true,
          houseId: true,
          house: {
            select: {
              id: true,
              ownerId: true,
              name: true,
              status: true,
            },
          },
        },
      },
    },
  })

  if (!post) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Không tìm thấy bài đăng')
  }

  const isAuthorOrAdmin =
    Boolean(viewer) && (viewer!.id === post.authorId || viewer!.roles.includes('ADMIN'))
  const isPubliclyVisible =
    post.status === 'PUBLISHED' &&
    post.moderationStatus === 'APPROVED' &&
    (!post.room || (!post.room.isHidden && post.room.house.status === 'ACTIVE')) &&
    (!post.isDemo || isDemoModeEnabled())

  if (!isPubliclyVisible && !isAuthorOrAdmin) {
    throw new PostServiceError(404, 'POST_NOT_FOUND', 'Bài đăng không còn hiển thị công khai')
  }

  const electricKwhNum = parseNonNegNumber(input.electricKwh, 80, 10_000, 'Số điện dự kiến (kWh)')
  const waterM3Num = parseNonNegNumber(input.waterM3, 6, 1_000, 'Số nước dự kiến (m³)')
  const occupants = parsePositiveInt(input.occupants, 1, 20, 'Số người dự kiến ở')
  const assumedElectricRate = parseOptionalAssumption(input.assumedElectricRate, 1_000_000, 'Đơn giá điện giả định')
  const assumedWaterRate = parseOptionalAssumption(input.assumedWaterRate, 1_000_000, 'Đơn giá nước giả định')
  const assumedDeposit = parseOptionalAssumption(input.assumedDeposit, 1_000_000_000, 'Tiền đặt cọc giả định')

  const now = new Date()
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999))
  const todayStartUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

  let electricRateRow: { price: Prisma.Decimal; effectiveFrom: Date } | null = null
  let waterRateRow: { price: Prisma.Decimal; effectiveFrom: Date; billingMode: 'METERED' | 'PER_PERSON' | null } | null = null
  let waterMeterMode: 'METERED' | 'PER_PERSON' | null = null
  let serviceFeeRows: Array<{ id: number; name: string; unit: 'HOUSE' | 'ROOM' | 'PERSON'; price: Prisma.Decimal }> = []
  let houseRoomCount = 1
  let hasActiveContract = false

  if (post.room) {
    const [rates, fees, roomCount, activeContract, activeWaterMeter] = await Promise.all([
      prisma.utilityRate.findMany({
        where: { houseId: post.room.houseId, effectiveFrom: { lte: todayUtc } },
        orderBy: [{ effectiveFrom: 'desc' }, { id: 'desc' }],
        select: { type: true, price: true, effectiveFrom: true, billingMode: true },
      }),
      prisma.serviceFee.findMany({
        where: {
          houseId: post.room.houseId,
          effectiveFrom: { lte: todayUtc },
          effectiveTo: { gte: todayStartUtc },
        },
        orderBy: { id: 'asc' },
        select: { id: true, name: true, unit: true, price: true },
      }),
      prisma.room.count({
        where: { houseId: post.room.houseId, status: { not: 'DELETED' } },
      }),
      prisma.contract.findFirst({
        where: { roomId: post.room.id, status: 'ACTIVE' },
        select: { id: true },
      }),
      prisma.utilityMeter.findFirst({
        where: { roomId: post.room.id, type: 'WATER', status: 'ACTIVE' },
        select: { billingMode: true },
      }),
    ])

    const eRate = rates.find((r) => r.type === 'ELECTRIC')
    const wRate = rates.find((r) => r.type === 'WATER')
    if (eRate) electricRateRow = { price: eRate.price, effectiveFrom: eRate.effectiveFrom }
    if (wRate) waterRateRow = { price: wRate.price, effectiveFrom: wRate.effectiveFrom, billingMode: wRate.billingMode }
    waterMeterMode = activeWaterMeter?.billingMode ?? null
    serviceFeeRows = fees
    houseRoomCount = Math.max(1, roomCount)
    hasActiveContract = Boolean(activeContract)
  }

  const electricQty = roundQuantity(electricKwhNum)
  const waterQtyM3 = roundQuantity(waterM3Num)
  const waterMode: 'METERED' | 'PER_PERSON' = waterRateRow?.billingMode ?? waterMeterMode ?? 'METERED'

  const recurringLines: TrueRentLine[] = []
  const assumptions: string[] = []
  const warnings: string[] = []

  if (post.room?.capacity && occupants > post.room.capacity) {
    warnings.push(`Số người dự kiến (${occupants} người) vượt sức chứa tối đa chủ trọ khai báo cho phòng này (${post.room.capacity} người).`)
  }

  // 1. Base monthly rent
  const basePrice = post.price !== null ? roundVnd(post.price) : post.room ? roundVnd(post.room.monthlyRent) : dec(0)
  const hasDisclosedRent = basePrice.gt(0)
  recurringLines.push({
    code: 'RENT',
    scope: 'RECURRING',
    label: 'Tiền thuê phòng cố định',
    formula: hasDisclosedRent ? `1 tháng × ${fmtVnd(basePrice)}` : 'Chưa công bố giá thuê',
    quantity: dec(1),
    unit: 'tháng',
    unitPrice: basePrice,
    amount: basePrice,
    source: hasDisclosedRent ? 'POST_DISCLOSED' : 'UNDISCLOSED',
    sourceLabel: hasDisclosedRent ? 'Giá niêm yết trên tin đăng' : 'Chưa công bố',
  })

  // 2. Electricity
  let electricUnitPrice = dec(0)
  let electricSource: CostDataSource = 'UNDISCLOSED'
  let electricSourceLabel = 'Chưa công bố đơn giá điện'
  if (electricRateRow) {
    electricUnitPrice = dec(electricRateRow.price)
    electricSource = 'HOUSE_CONFIG'
    electricSourceLabel = 'Đơn giá khu trọ công bố'
    assumptions.push(`Tiền điện ước tính cho ${electricQty.toString()} kWh/tháng theo đơn giá khu trọ ${fmtVnd(roundVnd(electricUnitPrice))}/kWh.`)
  } else if (assumedElectricRate !== null && assumedElectricRate > 0) {
    electricUnitPrice = dec(assumedElectricRate)
    electricSource = 'SEEKER_ASSUMPTION'
    electricSourceLabel = 'Giả định do bạn nhập'
    assumptions.push(`Chủ trọ chưa công bố giá điện — đang tạm tính theo đơn giá giả định bạn nhập (${fmtVnd(roundVnd(electricUnitPrice))}/kWh).`)
  } else {
    warnings.push('Đơn giá điện chưa được cung cấp; khoản điện đang tạm tính 0 đ cho đến khi bạn nhập đơn giá giả định hoặc hỏi chủ trọ.')
  }
  const electricAmount = lineAmount(electricQty, electricUnitPrice)
  recurringLines.push({
    code: 'ELECTRIC',
    scope: 'RECURRING',
    label: 'Tiền điện dự kiến',
    formula: `${electricQty.toString()} kWh × ${fmtVnd(roundVnd(electricUnitPrice))}`,
    quantity: electricQty,
    unit: 'kWh',
    unitPrice: roundVnd(electricUnitPrice),
    amount: electricAmount,
    source: electricSource,
    sourceLabel: electricSourceLabel,
  })

  // 3. Water (METERED or PER_PERSON)
  let waterUnitPrice = dec(0)
  let waterSource: CostDataSource = 'UNDISCLOSED'
  let waterSourceLabel = 'Chưa công bố đơn giá nước'
  if (waterRateRow) {
    waterUnitPrice = dec(waterRateRow.price)
    waterSource = 'HOUSE_CONFIG'
    waterSourceLabel = waterMode === 'PER_PERSON' ? 'Đơn giá nước/người của khu trọ' : 'Đơn giá nước/m³ của khu trọ'
    assumptions.push(
      waterMode === 'PER_PERSON'
        ? `Tiền nước khu trọ tính theo đầu người: ${occupants} người × ${fmtVnd(roundVnd(waterUnitPrice))}/người/tháng.`
        : `Tiền nước ước tính cho ${waterQtyM3.toString()} m³/tháng theo đơn giá khu trọ ${fmtVnd(roundVnd(waterUnitPrice))}/m³.`
    )
  } else if (assumedWaterRate !== null && assumedWaterRate > 0) {
    waterUnitPrice = dec(assumedWaterRate)
    waterSource = 'SEEKER_ASSUMPTION'
    waterSourceLabel = 'Giả định do bạn nhập'
    assumptions.push(`Chủ trọ chưa công bố giá nước — đang tạm tính theo đơn giá giả định bạn nhập (${fmtVnd(roundVnd(waterUnitPrice))}/m³).`)
  } else {
    warnings.push('Đơn giá nước chưa được cung cấp; khoản nước đang tạm tính 0 đ.')
  }
  const waterQty = waterMode === 'PER_PERSON' ? dec(occupants) : waterQtyM3
  const waterUnit = waterMode === 'PER_PERSON' ? 'người' : 'm³'
  const waterAmount = lineAmount(waterQty, waterUnitPrice)
  recurringLines.push({
    code: 'WATER',
    scope: 'RECURRING',
    label: waterMode === 'PER_PERSON' ? 'Tiền nước theo đầu người' : 'Tiền nước dự kiến',
    formula: `${waterQty.toString()} ${waterUnit} × ${fmtVnd(roundVnd(waterUnitPrice))}`,
    quantity: waterQty,
    unit: waterUnit,
    unitPrice: roundVnd(waterUnitPrice),
    amount: waterAmount,
    source: waterSource,
    sourceLabel: waterSourceLabel,
  })

  // 4. Service fees configured on the linked house
  for (const fee of serviceFeeRows) {
    const rawPrice = dec(fee.price)
    if (fee.unit === 'HOUSE') {
      const share = roundVnd(rawPrice.div(houseRoomCount))
      assumptions.push(
        `Phí "${fee.name}" (${fmtVnd(roundVnd(rawPrice))}/toàn khu) đang chia ước tính cho ${houseRoomCount} phòng trong khu; hóa đơn thực tế chia đều cho các phòng có hợp đồng hiệu lực trong kỳ.`
      )
      recurringLines.push({
        code: 'SERVICE',
        scope: 'RECURRING',
        label: `Phí dịch vụ: ${fee.name}`,
        formula: `${fmtVnd(roundVnd(rawPrice))} ÷ ${houseRoomCount} phòng (ước tính)`,
        quantity: dec(1),
        unit: 'phòng',
        unitPrice: share,
        amount: share,
        source: 'HOUSE_CONFIG',
        sourceLabel: 'Phí chung khu trọ (ước tính theo phòng)',
      })
    } else {
      const qty = fee.unit === 'PERSON' ? dec(occupants) : dec(1)
      const unitName = fee.unit === 'PERSON' ? 'người' : 'phòng'
      const amt = lineAmount(qty, rawPrice)
      recurringLines.push({
        code: 'SERVICE',
        scope: 'RECURRING',
        label: `Phí dịch vụ: ${fee.name}`,
        formula: `${qty.toString()} ${unitName} × ${fmtVnd(roundVnd(rawPrice))}`,
        quantity: qty,
        unit: unitName,
        unitPrice: roundVnd(rawPrice),
        amount: amt,
        source: 'HOUSE_CONFIG',
        sourceLabel: 'Phí dịch vụ khu trọ công bố',
      })
    }
  }

  // 5. Security deposit (one-time at move-in) for first-month total (US-124)
  let depositAmount = dec(0)
  let depositSource: CostDataSource = 'UNDISCLOSED'
  let depositSourceLabel = 'Chưa công bố tiền cọc'
  if (post.depositAmount !== null) {
    depositAmount = roundVnd(post.depositAmount)
    depositSource = 'POST_DISCLOSED'
    depositSourceLabel = 'Tiền cọc công bố trên tin đăng'
  } else if (assumedDeposit !== null && assumedDeposit > 0) {
    depositAmount = roundVnd(assumedDeposit)
    depositSource = 'SEEKER_ASSUMPTION'
    depositSourceLabel = 'Tiền cọc giả định do bạn nhập'
    assumptions.push(`Chủ trọ chưa công bố tiền đặt cọc — tổng tháng đầu đang cộng khoản cọc giả định bạn nhập (${fmtVnd(depositAmount)}).`)
  } else {
    warnings.push('Tiền đặt cọc chưa được công bố; tổng tiền tháng đầu chưa gồm khoản cọc cho đến khi chủ trọ xác nhận.')
  }

  const depositLine: TrueRentLine = {
    code: 'DEPOSIT',
    scope: 'ONE_TIME_MOVE_IN',
    label: 'Tiền đặt cọc ban đầu',
    formula:
      depositSource === 'UNDISCLOSED'
        ? 'Chưa công bố (hỏi rõ trước khi đặt cọc)'
        : `1 lần khi nhận phòng × ${fmtVnd(depositAmount)}`,
    quantity: dec(1),
    unit: 'lần',
    unitPrice: depositAmount,
    amount: depositAmount,
    source: depositSource,
    sourceLabel: depositSourceLabel,
  }

  const recurringMonthlyTotal = sumMoney(recurringLines.map((l) => l.amount))
  const moveInOneTimeTotal = depositLine.amount
  const firstMonthTotal = sumMoney([recurringMonthlyTotal, moveInOneTimeTotal])

  // US-130: Transparent disclosure audit (what IS provided vs what is UNDISCLOSED)
  const providedItems: DisclosureProvidedItem[] = []
  const missingItems: DisclosureMissingItem[] = []

  if (hasDisclosedRent) {
    providedItems.push({
      key: 'monthlyRent',
      label: 'Giá thuê phòng hàng tháng',
      category: 'COST',
      valueText: `${fmtVnd(basePrice)}/tháng`,
      sourceLabel: 'Tin đăng',
    })
  } else {
    missingItems.push({
      key: 'monthlyRent',
      label: 'Giá thuê phòng cố định hàng tháng',
      category: 'COST',
      impact: 'Không thể chốt chi phí thuê cơ bản mỗi tháng.',
      questionToAsk: 'Giá thuê phòng chính xác mỗi tháng là bao nhiêu và có cam kết giữ giá trong suốt kỳ hợp đồng không?',
    })
  }

  if (post.depositAmount !== null) {
    providedItems.push({
      key: 'depositAmount',
      label: 'Tiền đặt cọc',
      category: 'COST',
      valueText: fmtVnd(roundVnd(post.depositAmount)),
      sourceLabel: 'Tin đăng',
    })
  } else {
    missingItems.push({
      key: 'depositAmount',
      label: 'Mức tiền đặt cọc & điều kiện hoàn cọc',
      category: 'COST',
      impact: 'Tổng chi phí tháng đầu có thể tăng đáng kể (thường 1–2 tháng tiền phòng).',
      questionToAsk: 'Phòng yêu cầu đặt cọc bao nhiêu tiền và điều kiện hoàn trả đủ tiền cọc khi hết hạn hợp đồng là gì?',
    })
  }

  if (electricRateRow) {
    providedItems.push({
      key: 'electricRate',
      label: 'Đơn giá điện',
      category: 'COST',
      valueText: `${fmtVnd(roundVnd(electricRateRow.price))}/kWh`,
      sourceLabel: 'Bảng giá khu trọ',
    })
  } else {
    missingItems.push({
      key: 'electricRate',
      label: 'Đơn giá điện & công tơ riêng',
      category: 'COST',
      impact: 'Dễ phát sinh chênh lệch lớn vào mùa nóng nếu không rõ đơn giá mỗi kWh.',
      questionToAsk: 'Phòng có đồng hồ điện riêng không và đơn giá tính bao nhiêu đồng/kWh?',
    })
  }

  if (waterRateRow) {
    providedItems.push({
      key: 'waterRate',
      label: 'Đơn giá & cách tính nước',
      category: 'COST',
      valueText:
        waterMode === 'PER_PERSON'
          ? `${fmtVnd(roundVnd(waterRateRow.price))}/người/tháng (khoán đầu người)`
          : `${fmtVnd(roundVnd(waterRateRow.price))}/m³ (theo đồng hồ)`,
      sourceLabel: 'Bảng giá khu trọ',
    })
  } else {
    missingItems.push({
      key: 'waterRate',
      label: 'Đơn giá & phương thức tính tiền nước',
      category: 'COST',
      impact: 'Chưa rõ tính theo m³ đồng hồ hay khoán theo đầu người.',
      questionToAsk: 'Tiền nước tính theo đồng hồ (đ/m³) hay theo đầu người (đ/người/tháng)?',
    })
  }

  if (serviceFeeRows.length > 0) {
    providedItems.push({
      key: 'serviceFees',
      label: 'Phí dịch vụ định kỳ',
      category: 'COST',
      valueText: serviceFeeRows
        .map((f) => `${f.name}: ${fmtVnd(roundVnd(f.price))}/${f.unit === 'PERSON' ? 'người' : f.unit === 'HOUSE' ? 'khu' : 'phòng'}`)
        .join(' · '),
      sourceLabel: 'Bảng phí khu trọ',
    })
  } else {
    missingItems.push({
      key: 'serviceFees',
      label: 'Phí dịch vụ (giữ xe, Wi-Fi, rác, vệ sinh, thang máy)',
      category: 'COST',
      impact: 'Có thể phát sinh thêm 100.000–400.000 đ/tháng ngoài tiền phòng.',
      questionToAsk: 'Ngoài tiền phòng và điện nước, phòng có thu thêm phí gửi xe, Wi-Fi, rác hay vệ sinh chung không (hoặc đã miễn phí)?',
    })
  }

  const effectiveArea = post.area !== null ? Number(post.area) : post.room?.area ?? null
  const capacity = post.room?.capacity ?? null
  if (effectiveArea && effectiveArea > 0 && capacity && capacity > 0) {
    providedItems.push({
      key: 'spaceAndCapacity',
      label: 'Diện tích & sức chứa tối đa',
      category: 'TERM',
      valueText: `${effectiveArea} m² · Tối đa ${capacity} người`,
      sourceLabel: 'Hồ sơ phòng',
    })
  } else {
    missingItems.push({
      key: 'spaceAndCapacity',
      label: !effectiveArea ? 'Diện tích thực tế & giới hạn số người ở' : 'Giới hạn số người ở tối đa trong phòng',
      category: 'TERM',
      impact: 'Ảnh hưởng đến nhu cầu ở ghép và các khoản phí tính theo đầu người.',
      questionToAsk: 'Phòng giới hạn tối đa bao nhiêu người ở và có phụ thu khi thêm người ở cùng không?',
    })
  }

  if (post.minLeaseMonths !== null && post.minLeaseMonths > 0) {
    providedItems.push({
      key: 'minLeaseMonths',
      label: 'Thời hạn thuê tối thiểu',
      category: 'TERM',
      valueText: `Tối thiểu ${post.minLeaseMonths} tháng`,
      sourceLabel: 'Tin đăng',
    })
  } else {
    missingItems.push({
      key: 'minLeaseMonths',
      label: 'Thời hạn hợp đồng tối thiểu',
      category: 'TERM',
      impact: 'Rủi ro mất cọc nếu cần chuyển đi sớm hơn kỳ hạn cam kết.',
      questionToAsk: 'Hợp đồng yêu cầu ký tối thiểu bao nhiêu tháng?',
    })
  }

  if (post.noticeDays !== null && post.noticeDays >= 0) {
    providedItems.push({
      key: 'noticeDays',
      label: 'Thời gian báo trước khi trả phòng',
      category: 'TERM',
      valueText: `Báo trước ${post.noticeDays} ngày`,
      sourceLabel: 'Tin đăng',
    })
  } else {
    missingItems.push({
      key: 'noticeDays',
      label: 'Số ngày báo trước khi kết thúc hợp đồng',
      category: 'TERM',
      impact: 'Không nắm rõ thời hạn báo trước dễ dẫn đến tranh chấp hoàn cọc.',
      questionToAsk: 'Khi muốn kết thúc hợp đồng hoặc không gia hạn thì cần báo trước bao nhiêu ngày?',
    })
  }

  const missingKeySet = new Set(missingItems.map((m) => m.key))

  // US-129: Pre-deposit safety checklist tailored to this listing
  const preDepositChecklist: PreDepositChecklistItem[] = [
    {
      id: 'visit_room',
      title: 'Xem phòng trực tiếp, kiểm tra khóa cửa, ánh sáng, sóng điện thoại & khu vực chung',
      guidance: 'Tuyệt đối không chuyển tiền đặt cọc từ xa khi chưa trực tiếp xem hiện trạng phòng thực tế.',
      priority: 'CRITICAL',
      linkedMissingKeys: ['spaceAndCapacity'],
      needsExtraAttention: missingKeySet.has('spaceAndCapacity'),
    },
    {
      id: 'verify_landlord',
      title: 'Xác minh tư cách người nhận cọc (chính chủ khu trọ hoặc CTV được ủy quyền hợp lệ)',
      guidance: 'Đối chiếu họ tên người ký biên nhận cọc/hợp đồng và tài khoản nhận chuyển khoản.',
      priority: 'CRITICAL',
      linkedMissingKeys: [],
      needsExtraAttention: false,
    },
    {
      id: 'confirm_utility_rates',
      title: 'Chốt bằng văn bản đơn giá điện, đơn giá nước (m³ hay đầu người) và toàn bộ phí dịch vụ',
      guidance: 'Đảm bảo mọi khoản phí định kỳ hàng tháng được ghi rõ trong hợp đồng, không thỏa thuận miệng.',
      priority: 'CRITICAL',
      linkedMissingKeys: ['electricRate', 'waterRate', 'serviceFees'],
      needsExtraAttention:
        missingKeySet.has('electricRate') || missingKeySet.has('waterRate') || missingKeySet.has('serviceFees'),
    },
    {
      id: 'check_meters',
      title: 'Chụp ảnh chỉ số đồng hồ điện, đồng hồ nước tại thời điểm nhận bàn giao phòng',
      guidance: 'Chỉ số bàn giao là mốc gốc để tính kỳ hóa đơn đầu tiên.',
      priority: 'RECOMMENDED',
      linkedMissingKeys: ['electricRate', 'waterRate'],
      needsExtraAttention: false,
    },
    {
      id: 'confirm_deposit_terms',
      title: 'Kiểm tra rõ số tiền cọc, thời hạn thuê tối thiểu, số ngày báo trước và điều kiện hoàn cọc',
      guidance: 'Yêu cầu biên nhận cọc ghi rõ ngày bàn giao phòng và trường hợp được hoàn 100% cọc.',
      priority: 'CRITICAL',
      linkedMissingKeys: ['depositAmount', 'minLeaseMonths', 'noticeDays'],
      needsExtraAttention:
        missingKeySet.has('depositAmount') || missingKeySet.has('minLeaseMonths') || missingKeySet.has('noticeDays'),
    },
    {
      id: 'check_inventory',
      title: 'Kiểm kê nội thất, thiết bị đi kèm và ghi nhận các vết hư hỏng sẵn có vào biên bản bàn giao',
      guidance: 'Tránh bị khấu trừ tiền cọc oan cho những hao mòn đã tồn tại trước khi dọn vào.',
      priority: 'RECOMMENDED',
      linkedMissingKeys: [],
      needsExtraAttention: false,
    },
  ]

  // US-127: Public-safe contract ↔ listing synchronization status
  const isAvailableToRent =
    post.status === 'PUBLISHED' &&
    (!post.room || (post.room.status === 'AVAILABLE' && !post.room.isHidden && !hasActiveContract))

  const contractSync = {
    isLinkedToRoom: Boolean(post.room),
    roomStatus: post.room?.status ?? null,
    hasActiveContract,
    postStatus: post.status,
    isAvailableToRent,
    isConsistent: hasActiveContract ? post.status !== 'PUBLISHED' : true,
    summaryLabel: !post.room
      ? 'Tin đăng độc lập chưa liên kết mã phòng quản trị — hãy xác nhận tình trạng phòng trống trực tiếp với người đăng.'
      : hasActiveContract || post.room.status === 'OCCUPIED' || post.status === 'RENTED'
        ? 'Đồng bộ hợp đồng: Phòng đã có hợp đồng thuê hiệu lực — bài đăng đã ngừng tiếp nhận khách mới.'
        : post.room.status === 'MAINTENANCE'
          ? 'Đồng bộ phòng: Phòng đang tạm ngưng để bảo trì.'
          : 'Đồng bộ hợp đồng: Phòng liên kết hiện không có hợp đồng hiệu lực (Đang trống, sẵn sàng nhận khách).',
  }

  return plainMoney({
    postId: post.id,
    postType: post.type,
    isEstimateOnly: true,
    disclaimer:
      'Bảng tính TrueRent dưới đây là chi phí ước tính tham khảo trước khi thuê dựa trên mức sử dụng dự kiến của bạn — KHÔNG phải hóa đơn thanh toán thực tế.',
    inputs: {
      electricKwh: electricQty,
      waterM3: waterQtyM3,
      occupants,
      waterBillingMode: waterMode,
      assumedElectricRate,
      assumedWaterRate,
      assumedDeposit,
    },
    configuredRates: {
      monthlyRent: hasDisclosedRent ? basePrice : null,
      depositAmount: post.depositAmount !== null ? roundVnd(post.depositAmount) : null,
      electricRate: electricRateRow ? roundVnd(electricRateRow.price) : null,
      waterRate: waterRateRow ? roundVnd(waterRateRow.price) : null,
      waterBillingMode: waterRateRow || waterMeterMode ? waterMode : null,
      minLeaseMonths: post.minLeaseMonths,
      noticeDays: post.noticeDays,
      roomCapacity: post.room?.capacity ?? null,
    },
    recurringLines,
    depositLine,
    totals: {
      recurringMonthlyTotal,
      moveInOneTimeTotal,
      firstMonthTotal,
    },
    assumptions,
    warnings,
    disclosure: {
      totalChecked: providedItems.length + missingItems.length,
      providedCount: providedItems.length,
      missingCount: missingItems.length,
      completenessPercent: Math.round(
        (providedItems.length / Math.max(1, providedItems.length + missingItems.length)) * 100
      ),
      providedItems,
      missingItems,
    },
    preDepositChecklist,
    contractSync,
  })
}

export const MAX_COMPARE_ROOMS = 3

/**
 * US-125: Side-by-side TrueRent comparison for up to 3 rooms.
 * Reuses estimatePostTrueRent directly without modifying any approved billing formula.
 */
export async function comparePostsTrueRent(
  postIdsInput: unknown,
  input: TrueRentEstimateInput = {},
  viewer?: PostActor
) {
  let rawList: unknown[] = []
  if (Array.isArray(postIdsInput)) {
    rawList = postIdsInput
  } else if (typeof postIdsInput === 'string') {
    rawList = postIdsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }

  if (rawList.length === 0) {
    throw new PostServiceError(400, 'COMPARE_IDS_REQUIRED', 'Vui lòng chọn ít nhất 1 phòng để so sánh chi phí TrueRent')
  }

  const dedupedIds: number[] = []
  for (const item of rawList) {
    const id = Number(item)
    if (!Number.isInteger(id) || id <= 0) {
      throw new PostServiceError(400, 'INVALID_COMPARE_ID', 'Mã tin đăng so sánh phải là số nguyên dương hợp lệ')
    }
    if (!dedupedIds.includes(id)) {
      dedupedIds.push(id)
    }
  }

  if (dedupedIds.length > MAX_COMPARE_ROOMS) {
    throw new PostServiceError(
      400,
      'COMPARE_LIMIT_EXCEEDED',
      `Chỉ được chọn tối đa ${MAX_COMPARE_ROOMS} phòng để so sánh chi phí TrueRent cùng lúc`
    )
  }

  const postsMeta = await prisma.post.findMany({
    where: { id: { in: dedupedIds } },
    select: {
      id: true,
      type: true,
      title: true,
      location: true,
      area: true,
      roomType: true,
      amenities: true,
      isDemo: true,
      needsUpdate: true,
      needsUpdateReason: true,
      statusConfirmedAt: true,
      statusConfirmedSource: true,
      syncSnapshot: true,
      referralCode: true,
      roomId: true,
      createdAt: true,
      updatedAt: true,
      photos: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
    },
  })

  const metaById = new Map(postsMeta.map((p) => [p.id, p]))
  for (const id of dedupedIds) {
    const meta = metaById.get(id)
    if (!meta) {
      throw new PostServiceError(404, 'POST_NOT_FOUND', `Không tìm thấy bài đăng #${id}`)
    }
    if (meta.type !== 'FOR_RENT') {
      throw new PostServiceError(
        400,
        'COMPARE_ONLY_FOR_RENT',
        `Chỉ hỗ trợ so sánh chi phí TrueRent cho tin Cho thuê phòng (#${id} là tin ${meta.type})`
      )
    }
  }

  const [estimates, trustMap] = await Promise.all([
    Promise.all(dedupedIds.map((id) => estimatePostTrueRent(id, input, viewer))),
    buildBatchTrustSummaries(postsMeta),
  ])

  const rooms = dedupedIds.map((id, idx) => {
    const meta = metaById.get(id)!
    const est = estimates[idx]
    const rentLine = est.recurringLines.find((l) => l.code === 'RENT')
    const electricLine = est.recurringLines.find((l) => l.code === 'ELECTRIC')
    const waterLine = est.recurringLines.find((l) => l.code === 'WATER')
    const serviceLines = est.recurringLines.filter((l) => l.code === 'SERVICE')
    const serviceFeesTotal = Number(sumMoney(serviceLines.map((s) => dec(s.amount))))

    return {
      postId: id,
      title: meta.title,
      location: meta.location,
      area: meta.area !== null ? Number(meta.area) : null,
      roomType: meta.roomType || 'Phòng trọ',
      amenities: Array.isArray(meta.amenities) ? (meta.amenities as string[]) : [],
      coverUrl: meta.photos[0]?.url || '/images/hero-residence.jpg',
      isDemo: Boolean(meta.isDemo),
      trustSummary: trustMap.get(id) ?? null,
      costs: {
        monthlyRent: rentLine?.amount ?? 0,
        rentSourceLabel: rentLine?.sourceLabel ?? 'Chưa công bố',
        electricAmount: electricLine?.amount ?? 0,
        electricUnitPrice: electricLine?.unitPrice ?? 0,
        electricFormula: electricLine?.formula ?? '',
        electricSource: electricLine?.source ?? 'UNDISCLOSED',
        waterAmount: waterLine?.amount ?? 0,
        waterUnitPrice: waterLine?.unitPrice ?? 0,
        waterUnit: waterLine?.unit ?? 'm³',
        waterFormula: waterLine?.formula ?? '',
        waterSource: waterLine?.source ?? 'UNDISCLOSED',
        serviceFeesTotal,
        serviceLines: serviceLines.map((s) => ({
          label: s.label,
          formula: s.formula,
          amount: s.amount,
        })),
        depositAmount: est.depositLine.amount,
        depositFormula: est.depositLine.formula,
        depositSource: est.depositLine.source,
        recurringMonthlyTotal: est.totals.recurringMonthlyTotal,
        firstMonthTotal: est.totals.firstMonthTotal,
      },
      leaseTerms: {
        minLeaseMonths: est.configuredRates.minLeaseMonths,
        noticeDays: est.configuredRates.noticeDays,
        roomCapacity: est.configuredRates.roomCapacity,
      },
      disclosure: {
        completenessPercent: est.disclosure.completenessPercent,
        providedCount: est.disclosure.providedCount,
        missingCount: est.disclosure.missingCount,
        missingLabels: est.disclosure.missingItems.map((m) => m.label),
      },
      contractSync: est.contractSync,
      warnings: est.warnings,
    }
  })

  // Compute comparison highlights using Decimal arithmetic.
  // For lowestFirstMonthPostId, prefer rooms with a known/assumed deposit so hiding deposit (0 đ UNDISCLOSED) is never rewarded.
  const firstMonthPool = rooms.filter((r) => r.costs.depositSource !== 'UNDISCLOSED')
  const effectiveFirstPool = firstMonthPool.length > 0 ? firstMonthPool : rooms

  let lowestRecurringPostId = rooms[0].postId
  let lowestFirstMonthPostId = effectiveFirstPool[0].postId
  let mostTransparentPostId = rooms[0].postId
  let minRec = dec(rooms[0].costs.recurringMonthlyTotal)
  let maxRec = dec(rooms[0].costs.recurringMonthlyTotal)
  let minFirst = dec(effectiveFirstPool[0].costs.firstMonthTotal)
  let maxFirst = dec(rooms[0].costs.firstMonthTotal)
  let bestDisclosure = rooms[0].disclosure.completenessPercent

  for (const r of rooms) {
    const rec = dec(r.costs.recurringMonthlyTotal)
    const fst = dec(r.costs.firstMonthTotal)
    if (rec.lt(minRec)) {
      minRec = rec
      lowestRecurringPostId = r.postId
    }
    if (rec.gt(maxRec)) maxRec = rec
    if (fst.gt(maxFirst)) maxFirst = fst

    if (r.disclosure.completenessPercent > bestDisclosure) {
      bestDisclosure = r.disclosure.completenessPercent
      mostTransparentPostId = r.postId
    }
  }

  for (const r of effectiveFirstPool) {
    const fst = dec(r.costs.firstMonthTotal)
    if (fst.lt(minFirst)) {
      minFirst = fst
      lowestFirstMonthPostId = r.postId
    }
  }

  return plainMoney({
    maxCompareRooms: MAX_COMPARE_ROOMS,
    isEstimateOnly: true,
    disclaimer: estimates[0].disclaimer,
    sharedInputs: estimates[0].inputs,
    highlights: {
      lowestRecurringPostId,
      lowestFirstMonthPostId,
      mostTransparentPostId,
      recurringSpread: maxRec.minus(minRec),
      firstMonthSpread: maxFirst.minus(minFirst),
    },
    rooms,
  })
}
