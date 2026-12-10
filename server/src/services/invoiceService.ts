import crypto from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { ContractError, tenantScope, withOwnerContract } from './contractService.js'
import { allocateEvenly, dec, lineAmount, naturalCompare, plainMoney, roundQuantity, roundVnd, sumMoney } from '../utils/money.js'

export class InvoiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

type D = Prisma.Decimal
type ItemType = 'RENT' | 'ELECTRIC' | 'WATER' | 'SERVICE' | 'ADJUSTMENT' | 'DISCOUNT'
interface Line {
  itemType: ItemType
  description: string
  quantity: D
  unitPrice: D
  amount: D
}

export const RECEIVABLE_STATUSES = ['ISSUED', 'PARTIALLY_PAID', 'PAID'] as const
export const INVOICE_STATUSES = ['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID'] as const

function periodBounds(periodMonth: string): { periodStart: Date; periodEnd: Date } {
  const [yStr, mStr] = periodMonth.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  return {
    periodStart: new Date(Date.UTC(year, month - 1, 1)),
    periodEnd: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
  }
}

const hashToken = (raw: string) => crypto.createHash('sha256').update(raw).digest('hex')
const itemView = { itemType: true, description: true, quantity: true, unitPrice: true, amount: true } as const

/**
 * US-062..US-065. Pure computation, all arithmetic in Decimal.
 * Rules (docs/DECISIONS.md, approved 2026-12-10):
 *  - every line is rounded to a whole VND, ROUND_HALF_UP; total = exact sum of the rounded lines;
 *  - HOUSE-unit fees are split evenly over the rooms that have an ACTIVE contract overlapping the period,
 *    leftover dong go one each to the first rooms in natural room-code order;
 *  - quantities use 2 decimals (ERD DECIMAL(12,2)) and come from the exact decimal difference of the stored indices.
 */
type DbClient = Prisma.TransactionClient | typeof prisma

async function computeInvoiceLines(landlordId: number, contractId: number, periodMonth: string, db: DbClient = prisma) {
  const contract = await db.contract.findFirst({
    where: { id: contractId, landlordId },
    include: {
      room: { include: { house: { select: { id: true, name: true } } } },
      occupants: { select: { tenantId: true } },
    },
  })
  if (!contract) throw new InvoiceError(404, 'CONTRACT_NOT_FOUND', 'Không tìm thấy hợp đồng thuộc quyền quản lý')
  if (contract.status !== 'ACTIVE') {
    throw new InvoiceError(409, 'CONTRACT_NOT_ACTIVE', 'Chỉ lập hóa đơn cho hợp đồng đang hoạt động')
  }

  const { periodStart, periodEnd } = periodBounds(periodMonth)
  const houseId = contract.room.houseId
  const occupantCount = Math.max(1, (contract.tenantId ? 1 : 0) + contract.occupants.length)

  const [readings, rates, serviceFees, adjustments, activeContracts, waterMeters] = await Promise.all([
    db.utilityReading.findMany({
      where: { roomId: contract.roomId, periodMonth },
      include: { meter: { select: { type: true, meterCode: true, billingMode: true } } },
      orderBy: { id: 'asc' },
    }),
    db.utilityRate.findMany({
      where: { houseId, effectiveFrom: { lte: periodEnd } },
      orderBy: [{ effectiveFrom: 'desc' }, { id: 'desc' }],
    }),
    db.serviceFee.findMany({
      where: { houseId, effectiveFrom: { lte: periodEnd }, effectiveTo: { gte: periodStart } },
      orderBy: { id: 'asc' },
    }),
    db.utilityAdjustment.findMany({ where: { roomId: contract.roomId, periodMonth }, orderBy: { id: 'asc' } }),
    db.contract.findMany({
      where: {
        status: 'ACTIVE',
        room: { houseId },
        startDate: { lte: periodEnd },
        OR: [{ endDate: null }, { endDate: { gte: periodStart } }],
      },
      select: { roomId: true, room: { select: { roomNumber: true } } },
    }),
    db.utilityMeter.findMany({
      where: { roomId: contract.roomId, type: 'WATER', status: 'ACTIVE' },
      select: { meterCode: true, billingMode: true },
    }),
  ])

  const electricRate = rates.find((r) => r.type === 'ELECTRIC')
  const waterRate = rates.find((r) => r.type === 'WATER')
  const lines: Line[] = []
  const warnings: string[] = []

  // US-062: rent comes from the contract, never from room.monthlyRent
  const rent = roundVnd(contract.monthlyRent)
  lines.push({ itemType: 'RENT', description: `Tiền thuê phòng ${contract.room.roomNumber} (${periodMonth})`, quantity: dec(1), unitPrice: rent, amount: rent })

  // Quantity from the exact decimal difference of the stored indices (no binary-float noise), rounded to 2 dp.
  const quantityOf = (r: (typeof readings)[number], label: string) => {
    const raw = r.isReset ? dec(r.currentIndex) : dec(r.currentIndex).minus(dec(r.previousIndex))
    const qty = roundQuantity(raw)
    if (!qty.equals(raw)) warnings.push(`Chỉ số ${label} có hơn 2 chữ số thập phân (${raw.toString()}); đã làm tròn còn ${qty.toString()}`)
    return qty
  }

  // US-063: electric
  const electricReadings = readings.filter((r) => r.meter.type === 'ELECTRIC')
  if (electricReadings.length === 0) {
    warnings.push(`Chưa có chỉ số điện kỳ ${periodMonth}; hóa đơn chưa gồm tiền điện`)
  } else {
    const unitPrice = dec(electricRate?.price ?? 0)
    if (!electricRate) warnings.push('Chưa cấu hình đơn giá điện; tiền điện đang bằng 0')
    for (const r of electricReadings) {
      const quantity = quantityOf(r, `điện ${r.meter.meterCode}`)
      lines.push({
        itemType: 'ELECTRIC',
        description: r.isReset ? `Tiền điện ${r.meter.meterCode} (reset: ${r.currentIndex} kWh)` : `Tiền điện ${r.meter.meterCode} (${r.previousIndex} → ${r.currentIndex} kWh)`,
        quantity,
        unitPrice,
        amount: lineAmount(quantity, unitPrice),
      })
      if (r.anomalyFlag) warnings.push(`Cảnh báo bất thường điện (${r.meter.meterCode}): ${r.anomalyDetail}`)
    }
  }

  // US-064 & US-052: water (METERED or PER_PERSON).
  // Per BUSINESS_RULES.md §1 & ERD §4.3, the house's effective-dated UtilityRate is the authoritative pricing source.
  // However, if the room's active water meter configuration or recorded water readings conflict with the house water billing mode,
  // we reject with 409 WATER_BILLING_CONFLICT rather than silently guessing between two conflicting sources.
  const waterReadings = readings.filter((r) => r.meter.type === 'WATER')
  const waterPrice = dec(waterRate?.price ?? 0)
  const meterModes = [...new Set(waterMeters.map((m) => m.billingMode))]
  if (meterModes.length > 1) {
    throw new InvoiceError(
      409,
      'WATER_BILLING_CONFLICT',
      `Phòng ${contract.room.roomNumber} có nhiều cấu hình nước đang hoạt động mâu thuẫn (METERED và PER_PERSON)`,
    )
  }
  if (waterRate?.billingMode && meterModes.length === 1 && meterModes[0] !== waterRate.billingMode) {
    const conflicting = waterMeters[0]
    throw new InvoiceError(
      409,
      'WATER_BILLING_CONFLICT',
      `Cấu hình nước mâu thuẫn: đơn giá khu trọ tính theo ${waterRate.billingMode} nhưng đồng hồ ${conflicting.meterCode} của phòng đang đặt ${conflicting.billingMode}; vui lòng đồng bộ một phương pháp trước khi tính hóa đơn`,
    )
  }
  const waterMode = waterRate?.billingMode ?? meterModes[0] ?? 'METERED'
  if (waterMode === 'PER_PERSON' && waterReadings.length > 0) {
    throw new InvoiceError(
      409,
      'WATER_BILLING_CONFLICT',
      `Kỳ ${periodMonth} vừa đặt tính nước theo đầu người (PER_PERSON) vừa có chỉ số đồng hồ nước (${waterReadings.map((r) => r.meter.meterCode).join(', ')}); không tính hai phương pháp cùng kỳ`,
    )
  }
  if (waterMode === 'PER_PERSON') {
    if (!waterRate) warnings.push('Chưa cấu hình đơn giá nước theo đầu người của khu trọ; tiền nước đang bằng 0')
    lines.push({ itemType: 'WATER', description: `Tiền nước theo đầu người (${occupantCount} người)`, quantity: dec(occupantCount), unitPrice: waterPrice, amount: lineAmount(occupantCount, waterPrice) })
  } else if (waterReadings.length === 0) {
    warnings.push(`Chưa có chỉ số nước kỳ ${periodMonth}; hóa đơn chưa gồm tiền nước`)
  } else {
    if (!waterRate) warnings.push('Chưa cấu hình đơn giá nước; tiền nước đang bằng 0')
    for (const r of waterReadings) {
      const quantity = quantityOf(r, `nước ${r.meter.meterCode}`)
      lines.push({
        itemType: 'WATER',
        description: r.isReset ? `Tiền nước ${r.meter.meterCode} (reset: ${r.currentIndex} m³)` : `Tiền nước ${r.meter.meterCode} (${r.previousIndex} → ${r.currentIndex} m³)`,
        quantity,
        unitPrice: waterPrice,
        amount: lineAmount(quantity, waterPrice),
      })
      if (r.anomalyFlag) warnings.push(`Cảnh báo bất thường nước (${r.meter.meterCode}): ${r.anomalyDetail}`)
    }
  }

  // US-064: service fees, one line per fee
  const eligibleRooms = [...new Map(activeContracts.map((c) => [c.roomId, c.room.roomNumber])).entries()]
    .map(([roomId, roomNumber]) => ({ roomId, roomNumber }))
    .sort((a, b) => naturalCompare(a.roomNumber, b.roomNumber) || a.roomId - b.roomId)
  const houseFeeAllocations: { name: string; total: string; rooms: number; share: string }[] = []

  for (const fee of serviceFees) {
    const price = dec(fee.price)
    if (fee.unit === 'HOUSE') {
      const index = eligibleRooms.findIndex((r) => r.roomId === contract.roomId)
      if (index < 0) {
        warnings.push(`Phí "${fee.name}" tính theo khu trọ không áp dụng cho phòng ${contract.room.roomNumber} vì phòng không có hợp đồng ACTIVE trong kỳ ${periodMonth}`)
        continue
      }
      const total = roundVnd(price)
      if (!total.equals(price)) warnings.push(`Phí "${fee.name}" (${price.toString()}) không phải số đồng nguyên; đã làm tròn còn ${total.toString()} trước khi chia`)
      const share = allocateEvenly(total, eligibleRooms.length)[index]
      houseFeeAllocations.push({ name: fee.name, total: total.toString(), rooms: eligibleRooms.length, share: share.toString() })
      lines.push({
        itemType: 'SERVICE',
        description: `Phí ${fee.name} (chia ${eligibleRooms.length} phòng có hợp đồng, phần phòng ${contract.room.roomNumber})`,
        quantity: dec(1),
        unitPrice: share,
        amount: share,
      })
      continue
    }
    const quantity = fee.unit === 'PERSON' ? occupantCount : 1
    lines.push({
      itemType: 'SERVICE',
      description: `Phí ${fee.name} (${fee.unit === 'PERSON' ? `${quantity} người` : 'phòng'})`,
      quantity: dec(quantity),
      unitPrice: price,
      amount: lineAmount(quantity, price),
    })
  }

  // US-058: manual surcharges / discounts
  for (const adj of adjustments) {
    const amount = roundVnd(adj.amount)
    lines.push({ itemType: amount.isNegative() ? 'DISCOUNT' : 'ADJUSTMENT', description: adj.description, quantity: dec(1), unitPrice: amount, amount })
  }

  // US-065: the total is exactly the sum of the rounded lines. It is never clamped.
  const totalAmount = sumMoney(lines.map((l) => l.amount))
  if (totalAmount.isNegative()) warnings.push('Tổng hóa đơn âm do giảm trừ lớn hơn các khoản thu; cần kiểm tra lại trước khi lập hóa đơn')

  return {
    contractId: contract.id,
    roomNumber: contract.room.roomNumber,
    houseName: contract.room.house.name,
    periodMonth,
    periodStart,
    periodEnd,
    occupantCount,
    items: lines,
    totalAmount,
    warnings,
    snapshotData: {
      rule: 'ROUND_HALF_UP to whole VND per line; total = sum of rounded lines',
      contractMonthlyRent: contract.monthlyRent,
      electricRate: electricRate ? electricRate.price.toString() : null,
      waterRate: waterRate ? waterRate.price.toString() : null,
      waterBillingMode: waterRate ? waterMode : (meterModes[0] ?? null),
      occupantCount,
      readings: readings.map((r) => ({
        meterCode: r.meter.meterCode,
        type: r.meter.type,
        previousIndex: r.previousIndex,
        currentIndex: r.currentIndex,
        isReset: r.isReset,
      })),
      houseFeeAllocations,
      computedAt: new Date().toISOString(),
    },
  }
}

/** Public preview shape: every Decimal converted to a JSON number (whole VND, safe below 2^53). */
export async function computeInvoicePreview(landlordId: number, contractId: number, periodMonth: string) {
  return plainMoney(await computeInvoiceLines(landlordId, contractId, periodMonth))
}

type Computed = Awaited<ReturnType<typeof computeInvoiceLines>>

async function insertDraft(tx: Prisma.TransactionClient, preview: Computed, replacesInvoiceId?: number) {
  const invoiceCode = `INV-${preview.periodMonth.replace('-', '')}-${Date.now().toString(36).toUpperCase()}-${crypto.randomInt(1000, 9999)}`
  try {
    return await tx.invoice.create({
      data: {
        invoiceCode,
        contractId: preview.contractId,
        periodMonth: preview.periodMonth,
        periodStart: preview.periodStart,
        periodEnd: preview.periodEnd,
        totalAmount: preview.totalAmount,
        paidAmount: 0,
        status: 'DRAFT',
        snapshot: JSON.stringify(preview.snapshotData),
        replacesInvoiceId: replacesInvoiceId ?? null,
        items: { create: preview.items },
      },
      include: { items: true },
    })
  } catch (err: any) {
    if (err?.code === 'P2002') {
      throw new InvoiceError(409, 'DUPLICATE_INVOICE_PERIOD', `Hợp đồng đã có hóa đơn hiệu lực cho kỳ ${preview.periodMonth}`)
    }
    throw err
  }
}

const maxAmount = () => dec('9999999999.99') // DECIMAL(12,2); lazy so importing this module never touches Prisma

function assertNotNegative(preview: Computed) {
  if (preview.totalAmount.isNegative()) {
    throw new InvoiceError(409, 'NEGATIVE_INVOICE_TOTAL', 'Tổng hóa đơn âm; hãy kiểm tra các khoản giảm trừ của kỳ này')
  }
  if (preview.totalAmount.gt(maxAmount()) || preview.items.some((i) => i.amount.abs().gt(maxAmount()))) {
    throw new InvoiceError(409, 'AMOUNT_OUT_OF_RANGE', 'Số tiền vượt giới hạn lưu trữ của hóa đơn (tối đa 9.999.999.999,99)')
  }
}

// US-061: DRAFT creation, serialised per room so two concurrent requests cannot both create an effective invoice.
// The database also enforces it (unique index over every non-VOID invoice of a contract + period).
export async function createDraftInvoice(landlordId: number, contractId: number, periodMonth: string) {
  return withOwnerContract(landlordId, contractId, async (tx) => {
    const preview = await computeInvoiceLines(landlordId, contractId, periodMonth, tx)
    assertNotNegative(preview)
    const existing = await tx.invoice.findFirst({ where: { contractId, periodMonth, status: { not: 'VOID' } }, select: { invoiceCode: true } })
    if (existing) {
      throw new InvoiceError(409, 'DUPLICATE_INVOICE_PERIOD', `Hợp đồng đã có hóa đơn hiệu lực (${existing.invoiceCode}) cho kỳ ${periodMonth}`)
    }
    const created = await insertDraft(tx, preview)
    return { ...plainMoney(created), warnings: preview.warnings }
  })
}

// US-066: DRAFT -> ISSUED atomically; the conditional update makes a second concurrent issue fail.
export async function issueInvoice(landlordId: number, invoiceId: number) {
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } }, include: { items: true } })
    if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    if (inv.status !== 'DRAFT') {
      throw new InvoiceError(409, 'INVOICE_IMMUTABLE', 'Chỉ có thể phát hành hóa đơn ở trạng thái DRAFT; hóa đơn đã phát hành là bất biến')
    }
    const issuedAt = new Date()
    const frozenSnapshot = JSON.stringify({
      previousSnapshot: inv.snapshot ? JSON.parse(inv.snapshot) : null,
      items: inv.items,
      totalAmount: inv.totalAmount,
      issuedAt: issuedAt.toISOString(),
    })
    const moved = await tx.invoice.updateMany({ where: { id: inv.id, status: 'DRAFT' }, data: { status: 'ISSUED', issuedAt, snapshot: frozenSnapshot } })
    if (moved.count !== 1) throw new InvoiceError(409, 'INVOICE_IMMUTABLE', 'Hóa đơn vừa được phát hành hoặc thay đổi bởi thao tác khác')
    return plainMoney(await tx.invoice.findUniqueOrThrow({ where: { id: inv.id }, include: { items: true } }))
  })
}

// Only DRAFT invoices accept extra lines (US-066). The row is locked first so this cannot race with issue.
export async function updateDraftInvoiceAdjustment(landlordId: number, invoiceId: number, description: string, amount: number) {
  return prisma.$transaction(async (tx) => {
    const exists = await tx.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } }, select: { id: true } })
    if (!exists) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    const locked = await tx.invoice.updateMany({ where: { id: invoiceId, status: 'DRAFT' }, data: { updatedAt: new Date() } })
    if (locked.count !== 1) throw new InvoiceError(409, 'INVOICE_IMMUTABLE', 'Không thể chỉnh sửa hóa đơn đã phát hành hoặc đã hủy')
    const rounded = roundVnd(amount)
    if (rounded.abs().gt(maxAmount())) {
      throw new InvoiceError(409, 'AMOUNT_OUT_OF_RANGE', 'Số tiền vượt giới hạn lưu trữ của hóa đơn (tối đa 9.999.999.999,99)')
    }
    await tx.invoiceItem.create({
      data: { invoiceId, itemType: rounded.isNegative() ? 'DISCOUNT' : 'ADJUSTMENT', description: description.trim(), quantity: 1, unitPrice: rounded, amount: rounded },
    })
    const items = await tx.invoiceItem.findMany({ where: { invoiceId } })
    const totalAmount = sumMoney(items.map((i) => i.amount))
    if (totalAmount.isNegative()) throw new InvoiceError(409, 'NEGATIVE_INVOICE_TOTAL', 'Khoản điều chỉnh làm tổng hóa đơn âm')
    if (totalAmount.gt(maxAmount())) {
      throw new InvoiceError(409, 'AMOUNT_OUT_OF_RANGE', 'Số tiền vượt giới hạn lưu trữ của hóa đơn (tối đa 9.999.999.999,99)')
    }
    return plainMoney(await tx.invoice.update({ where: { id: invoiceId }, data: { totalAmount }, include: { items: true } }))
  })
}

async function voidInTransaction(tx: Prisma.TransactionClient, landlordId: number, inv: { id: number; status: string; paidAmount: D }, reason: string, extra?: Record<string, unknown>) {
  if (inv.status === 'VOID') throw new InvoiceError(409, 'ALREADY_VOID', 'Hóa đơn đã bị hủy trước đó')
  if (inv.paidAmount.gt(0) || inv.status === 'PAID') {
    throw new InvoiceError(409, 'INVOICE_HAS_PAYMENT', 'Không thể hủy hóa đơn đã ghi nhận thanh toán')
  }
  const now = new Date()
  const moved = await tx.invoice.updateMany({
    where: { id: inv.id, status: inv.status, paidAmount: 0 },
    data: { status: 'VOID', voidReason: reason, voidedAt: now, voidedBy: landlordId },
  })
  if (moved.count !== 1) throw new InvoiceError(409, 'INVOICE_CHANGED', 'Hóa đơn vừa thay đổi bởi thao tác khác; vui lòng tải lại')
  await tx.invoiceShareToken.updateMany({ where: { invoiceId: inv.id, revokedAt: null }, data: { revokedAt: now } })
  await tx.auditLog.create({
    data: { userId: landlordId, action: 'INVOICE_VOIDED', resource: 'invoice', resourceId: inv.id, changes: JSON.stringify({ reason, ...extra }) },
  })
}

// US-067: VOID with reason, actor and time. Rows are kept and public share links are revoked in the same transaction.
export async function voidInvoice(landlordId: number, invoiceId: number, reason: string) {
  if (!reason.trim()) throw new InvoiceError(400, 'VOID_REASON_REQUIRED', 'Bắt buộc nhập lý do hủy hóa đơn')
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } } })
    if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    await voidInTransaction(tx, landlordId, inv, reason.trim())
    return plainMoney(await tx.invoice.findUniqueOrThrow({ where: { id: inv.id }, include: { items: true } }))
  })
}

/**
 * US-066: ISSUED invoices are never edited. To correct one, the landlord VOIDs it (reason, actor, time, audit entry) and
 * a replacement DRAFT is created in the same transaction, linked through replacesInvoiceId and recomputed from current data.
 * If anything fails (contract no longer ACTIVE, negative total, ...) the original stays ISSUED untouched.
 */
export async function replaceInvoice(landlordId: number, invoiceId: number, reason: string) {
  if (!reason.trim()) throw new InvoiceError(400, 'VOID_REASON_REQUIRED', 'Bắt buộc nhập lý do thay thế hóa đơn')
  const found = await prisma.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } }, select: { contractId: true } })
  if (!found) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')

  return withOwnerContract(landlordId, found.contractId, async (tx) => {
    const inv = await tx.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } } })
    if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    if (inv.status !== 'ISSUED') {
      throw new InvoiceError(409, 'INVOICE_NOT_REPLACEABLE', 'Chỉ thay thế được hóa đơn đã phát hành (ISSUED); hóa đơn nháp có thể sửa hoặc hủy trực tiếp')
    }
    const preview = await computeInvoiceLines(landlordId, inv.contractId, inv.periodMonth, tx)
    assertNotNegative(preview)
    await voidInTransaction(tx, landlordId, inv, reason.trim(), { replacement: true })
    const replacement = await insertDraft(tx, preview, inv.id)
    await tx.auditLog.create({
      data: { userId: landlordId, action: 'INVOICE_REPLACED', resource: 'invoice', resourceId: inv.id, changes: JSON.stringify({ reason: reason.trim(), replacementInvoiceId: replacement.id }) },
    })
    return {
      voided: plainMoney(await tx.invoice.findUniqueOrThrow({ where: { id: inv.id }, include: { items: true } })),
      replacement: { ...plainMoney(replacement), warnings: preview.warnings },
    }
  })
}

export interface OwnerInvoiceFilters {
  periodMonth?: string
  houseId?: number
  status?: (typeof INVOICE_STATUSES)[number]
  page?: number
  limit?: number
}

// US-070: filters, pagination and receivable statistics (ISSUED/PAID only; drafts are not debt, VOID is cancelled).
export async function listOwnerInvoices(landlordId: number, filters: OwnerInvoiceFilters) {
  const page = Math.max(1, filters.page ?? 1)
  const limit = Math.min(50, Math.max(1, filters.limit ?? 10))
  const scope: Prisma.InvoiceWhereInput = {
    contract: { landlordId, ...(filters.houseId ? { room: { houseId: filters.houseId } } : {}) },
    ...(filters.periodMonth ? { periodMonth: filters.periodMonth } : {}),
  }
  const where: Prisma.InvoiceWhereInput = { ...scope, ...(filters.status ? { status: filters.status } : {}) }
  const statsStatuses = filters.status ? RECEIVABLE_STATUSES.filter((s) => s === filters.status) : [...RECEIVABLE_STATUSES]

  const [total, rows, sums] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({
      where,
      include: {
        items: true,
        replacesInvoice: { select: { invoiceCode: true } },
        replacedBy: { select: { invoiceCode: true, status: true } },
        contract: { select: { id: true, tenantId: true, room: { select: { roomNumber: true, house: { select: { id: true, name: true } } } } } },
      },
      orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    statsStatuses.length === 0
      ? Promise.resolve(null)
      : prisma.invoice.aggregate({ where: { ...scope, status: { in: statsStatuses } }, _sum: { totalAmount: true, paidAmount: true } }),
  ])

  const totalBilled = dec(sums?._sum.totalAmount ?? 0)
  const totalPaid = dec(sums?._sum.paidAmount ?? 0)
  return plainMoney({
    items: rows,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    stats: { totalBilled, totalPaid, totalUnpaid: Prisma.Decimal.max(0, totalBilled.minus(totalPaid)) },
  })
}

// US-068: tenant / co-occupant sees only issued invoices of their own contracts, through an explicit field whitelist.
export async function listTenantInvoices(tenantId: number) {
  const rows = await prisma.invoice.findMany({
    where: { status: { not: 'DRAFT' }, contract: tenantScope(tenantId) },
    select: {
      id: true,
      invoiceCode: true,
      periodMonth: true,
      periodStart: true,
      periodEnd: true,
      totalAmount: true,
      paidAmount: true,
      status: true,
      issuedAt: true,
      items: { select: itemView, orderBy: { id: 'asc' } },
      replacesInvoice: { select: { invoiceCode: true } },
      replacedBy: { where: { status: { not: 'DRAFT' } }, select: { invoiceCode: true } },
      contract: { select: { id: true, room: { select: { roomNumber: true, house: { select: { name: true, address: true } } } } } },
    },
    orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
  })
  return plainMoney(rows)
}

// US-069: high-entropy share links; the public lookup hides PII and internal ids.
export async function createInvoiceShareLink(landlordId: number, invoiceId: number, ttlHours = 72) {
  const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } } })
  if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
  if (inv.status === 'DRAFT') throw new InvoiceError(409, 'INVOICE_NOT_ISSUED', 'Chỉ chia sẻ hóa đơn đã phát hành')
  if (inv.status === 'VOID') throw new InvoiceError(409, 'INVOICE_VOID', 'Không thể chia sẻ hóa đơn đã hủy')
  const rawToken = crypto.randomBytes(32).toString('hex') // 256-bit entropy
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000)
  const record = await prisma.invoiceShareToken.create({ data: { invoiceId: inv.id, tokenHash: hashToken(rawToken), expiresAt, createdBy: landlordId } })
  return { id: record.id, token: rawToken, expiresAt }
}

export async function revokeInvoiceShareLinks(landlordId: number, invoiceId: number) {
  const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } } })
  if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
  await prisma.invoiceShareToken.updateMany({ where: { invoiceId: inv.id, revokedAt: null }, data: { revokedAt: new Date() } })
}

export async function getPublicInvoiceByToken(rawToken: string) {
  const invalid = () => new InvoiceError(404, 'SHARE_TOKEN_INVALID', 'Liên kết hóa đơn không hợp lệ hoặc đã hết hạn')
  if (!/^[0-9a-f]{64}$/.test(rawToken)) throw invalid()
  const tokenRow = await prisma.invoiceShareToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: {
      invoice: {
        include: {
          items: { select: itemView, orderBy: { id: 'asc' } },
          contract: { select: { room: { select: { roomNumber: true, house: { select: { name: true } } } } } },
        },
      },
    },
  })
  if (!tokenRow || tokenRow.revokedAt || tokenRow.expiresAt < new Date()) throw invalid()
  const inv = tokenRow.invoice
  if (inv.status === 'DRAFT' || inv.status === 'VOID') throw invalid()
  return plainMoney({
    invoiceCode: inv.invoiceCode,
    periodMonth: inv.periodMonth,
    status: inv.status,
    roomNumber: inv.contract.room.roomNumber,
    houseName: inv.contract.room.house.name,
    items: inv.items,
    totalAmount: inv.totalAmount,
    paidAmount: inv.paidAmount,
    remainingAmount: Prisma.Decimal.max(0, inv.totalAmount.minus(inv.paidAmount)),
    issuedAt: inv.issuedAt,
    expiresAt: tokenRow.expiresAt,
  })
}

export { ContractError }
