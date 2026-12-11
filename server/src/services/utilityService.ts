import { prisma } from '../index.js'
import { tenantScope } from './contractService.js'
import { dec, lineAmount, roundQuantity } from '../utils/money.js'

export class UtilityError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export type MeterType = 'ELECTRIC' | 'WATER'
export type BillingMode = 'METERED' | 'PER_PERSON'

async function assertOwnerRoom(landlordId: number, roomId: number) {
  const room = await prisma.room.findFirst({
    where: { id: roomId, house: { ownerId: landlordId } },
    select: { id: true, houseId: true, roomNumber: true },
  })
  if (!room) throw new UtilityError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng thuộc quyền quản lý')
  return room
}

async function assertRoomHistoryAccess(userId: number, roles: string[], roomId: number) {
  if (roles.includes('LANDLORD')) {
    const owned = await prisma.room.findFirst({
      where: { id: roomId, house: { ownerId: userId } },
      select: { id: true, houseId: true, roomNumber: true },
    })
    if (owned) return owned
  }
  if (roles.includes('COLLABORATOR')) {
    const collab = await prisma.room.findFirst({
      where: {
        id: roomId,
        house: {
          status: 'ACTIVE',
          collaborators: { some: { userId, status: 'ACTIVE' } },
        },
      },
      select: { id: true, houseId: true, roomNumber: true },
    })
    if (collab) return collab
  }
  throw new UtilityError(403, 'FORBIDDEN', 'Bạn không có quyền xem lịch sử điện nước phòng này')
}

// US-051 & US-052: Create electric or water meter (with water billingMode conflict check)
export async function createMeter(
  landlordId: number,
  input: {
    roomId: number
    type: MeterType
    meterCode: string
    billingMode?: BillingMode
    startedAt: Date
    alertThresholdPct?: number
  },
) {
  const room = await assertOwnerRoom(landlordId, input.roomId)
  const mode: BillingMode = input.type === 'ELECTRIC' ? 'METERED' : (input.billingMode ?? 'METERED')

  if (input.type === 'WATER') {
    const conflicting = await prisma.utilityMeter.findFirst({
      where: {
        roomId: room.id,
        type: 'WATER',
        status: 'ACTIVE',
        billingMode: { not: mode },
      },
    })
    if (conflicting) {
      throw new UtilityError(
        409,
        'WATER_MODE_CONFLICT',
        'Phòng đã có cấu hình nước khác đang hoạt động; không thể dùng hai phương pháp tính cùng kỳ',
      )
    }
  }

  try {
    return await prisma.utilityMeter.create({
      data: {
        houseId: room.houseId,
        roomId: room.id,
        type: input.type,
        meterCode: input.meterCode.trim(),
        billingMode: mode,
        startedAt: input.startedAt,
        alertThresholdPct: input.alertThresholdPct ?? 50,
      },
    })
  } catch (err: any) {
    if (err?.code === 'P2002') {
      throw new UtilityError(409, 'METER_CODE_EXISTS', 'Mã đồng hồ đã tồn tại trong khu trọ')
    }
    throw err
  }
}

// US-055: Auto-fetch previous valid reading for a meter
export async function getPreviousReading(landlordId: number, roomId: number, meterId: number) {
  await assertOwnerRoom(landlordId, roomId)
  const meter = await prisma.utilityMeter.findFirst({
    where: { id: meterId, roomId },
    select: { id: true, meterCode: true, type: true, billingMode: true, alertThresholdPct: true },
  })
  if (!meter) throw new UtilityError(404, 'METER_NOT_FOUND', 'Không tìm thấy đồng hồ')

  const latest = await prisma.utilityReading.findFirst({
    where: { meterId },
    orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
    select: { id: true, periodMonth: true, currentIndex: true, consumption: true, recordedAt: true },
  })

  return {
    meter,
    previousIndex: latest ? latest.currentIndex : 0,
    sourceReading: latest ?? null,
  }
}

// US-053, US-054, US-056, US-060: Record periodic electric/water reading
export async function recordReading(
  landlordId: number,
  input: {
    meterId: number
    periodMonth: string
    currentIndex: number
    previousIndex?: number
    isReset?: boolean
    resetReason?: string
    resetEvidence?: string
  },
) {
  const meter = await prisma.utilityMeter.findFirst({
    where: { id: input.meterId, house: { ownerId: landlordId } },
  })
  if (!meter) throw new UtilityError(404, 'METER_NOT_FOUND', 'Không tìm thấy đồng hồ thuộc quyền quản lý')
  if (meter.status !== 'ACTIVE') {
    throw new UtilityError(409, 'METER_INACTIVE', 'Đồng hồ không ở trạng thái hoạt động')
  }

  const latest = await prisma.utilityReading.findFirst({
    where: { meterId: meter.id },
    orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
  })

  const previousIndex = input.previousIndex ?? (latest ? latest.currentIndex : 0)
  const isReset = Boolean(input.isReset)

  if (isReset) {
    if (!input.resetReason?.trim() || !input.resetEvidence?.trim()) {
      throw new UtilityError(
        400,
        'RESET_EVIDENCE_REQUIRED',
        'Thao tác reset/thay đồng hồ bắt buộc phải có lý do và bằng chứng',
      )
    }
  } else if (input.currentIndex < previousIndex) {
    throw new UtilityError(
      400,
      'INDEX_LESS_THAN_PREVIOUS',
      'Chỉ số mới không được nhỏ hơn chỉ số cũ trừ trường hợp reset được duyệt',
    )
  }

  const consumption = isReset ? input.currentIndex : input.currentIndex - previousIndex
  if (consumption < 0) {
    throw new UtilityError(400, 'NEGATIVE_CONSUMPTION', 'Sản lượng tiêu thụ không được âm')
  }

  // US-060: Anomaly detection against previous reading's consumption (warning only)
  let anomalyFlag = false
  let anomalyDetail: string | null = null
  if (latest && latest.consumption > 0 && meter.alertThresholdPct > 0) {
    const increasePct = ((consumption - latest.consumption) / latest.consumption) * 100
    if (increasePct >= meter.alertThresholdPct) {
      anomalyFlag = true
      anomalyDetail = `Tăng ${increasePct.toFixed(1)}% so với kỳ ${latest.periodMonth} (ngưỡng ${meter.alertThresholdPct}%)`
    }
  }

  try {
    return await prisma.utilityReading.create({
      data: {
        meterId: meter.id,
        roomId: meter.roomId,
        periodMonth: input.periodMonth,
        previousIndex,
        currentIndex: input.currentIndex,
        consumption,
        isReset,
        resetReason: isReset ? input.resetReason?.trim() ?? null : null,
        resetEvidence: isReset ? input.resetEvidence?.trim() ?? null : null,
        recordedBy: landlordId,
        anomalyFlag,
        anomalyDetail,
      },
    })
  } catch (err: any) {
    if (err?.code === 'P2002') {
      throw new UtilityError(409, 'DUPLICATE_PERIOD_READING', 'Kỳ này đã có chỉ số cho đồng hồ này')
    }
    throw err
  }
}

// US-060: Update anomaly alert threshold on meter
export async function updateMeterThreshold(landlordId: number, meterId: number, thresholdPct: number) {
  const meter = await prisma.utilityMeter.findFirst({
    where: { id: meterId, house: { ownerId: landlordId } },
  })
  if (!meter) throw new UtilityError(404, 'METER_NOT_FOUND', 'Không tìm thấy đồng hồ')
  return prisma.utilityMeter.update({
    where: { id: meter.id },
    data: { alertThresholdPct: thresholdPct },
  })
}

// US-057: Room utility history (owner or authorized collaborator)
export async function getRoomUtilityHistory(userId: number, roles: string[], roomId: number) {
  const room = await assertRoomHistoryAccess(userId, roles, roomId)
  const [meters, readings, adjustments] = await Promise.all([
    prisma.utilityMeter.findMany({ where: { roomId: room.id }, orderBy: { id: 'asc' } }),
    prisma.utilityReading.findMany({
      where: { roomId: room.id },
      orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
      include: { meter: { select: { id: true, meterCode: true, type: true, billingMode: true } } },
    }),
    prisma.utilityAdjustment.findMany({
      where: { roomId: room.id },
      orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
    }),
  ])
  return { room, meters, readings, adjustments }
}

// US-058: Add periodic surcharge or discount
export async function addAdjustment(
  landlordId: number,
  input: { roomId: number; periodMonth: string; description: string; amount: number },
) {
  await assertOwnerRoom(landlordId, input.roomId)
  if (input.amount === 0) {
    throw new UtilityError(400, 'INVALID_AMOUNT', 'Số tiền điều chỉnh phải khác 0')
  }
  return prisma.utilityAdjustment.create({
    data: {
      roomId: input.roomId,
      periodMonth: input.periodMonth,
      description: input.description.trim(),
      amount: input.amount,
      createdBy: landlordId,
    },
  })
}

// US-059: Tenant transparent view of own contract's room readings + rates + formula
export async function getTenantContractUtilities(tenantId: number, contractId: number) {
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, ...tenantScope(tenantId) },
    select: {
      id: true,
      roomId: true,
      room: { select: { id: true, roomNumber: true, houseId: true } },
    },
  })
  if (!contract) throw new UtilityError(404, 'CONTRACT_NOT_FOUND', 'Không tìm thấy hợp đồng của bạn')

  const [readings, rates, adjustments] = await Promise.all([
    prisma.utilityReading.findMany({
      where: { roomId: contract.roomId },
      orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
      include: { meter: { select: { id: true, meterCode: true, type: true, billingMode: true } } },
    }),
    prisma.utilityRate.findMany({
      where: { houseId: contract.room.houseId },
      orderBy: { effectiveFrom: 'desc' },
    }),
    prisma.utilityAdjustment.findMany({
      where: { roomId: contract.roomId },
      orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
    }),
  ])

  const rateForPeriod = (type: MeterType, periodMonth: string) => {
    const [y, m] = periodMonth.split('-').map(Number)
    const periodEnd = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999))
    return rates.find((r) => r.type === type && r.effectiveFrom <= periodEnd)
  }

  const latestElectric = rates.find((r) => r.type === 'ELECTRIC')
  const latestWater = rates.find((r) => r.type === 'WATER')

  const items = readings.map((r) => {
    const rate = rateForPeriod(r.meter.type as MeterType, r.periodMonth)
    const unitPrice = Number(rate?.price ?? 0)
    const rawQty = r.isReset ? dec(r.currentIndex) : dec(r.currentIndex).minus(dec(r.previousIndex))
    const qty = roundQuantity(rawQty)
    const formula = r.isReset
      ? `${r.currentIndex} (reset) × ${unitPrice}`
      : `(${r.currentIndex} - ${r.previousIndex}) × ${unitPrice}`
    return {
      ...r,
      unitPrice,
      estimatedAmount: Number(lineAmount(qty, rate?.price ?? 0)),
      formula,
    }
  })

  return {
    contractId: contract.id,
    roomNumber: contract.room.roomNumber,
    electricRate: latestElectric ? Number(latestElectric.price) : null,
    waterRate: latestWater ? Number(latestWater.price) : null,
    waterBillingMode: latestWater?.billingMode ?? null,
    readings: items,
    adjustments,
  }
}
