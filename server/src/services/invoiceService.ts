import crypto from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { tenantScope, withOwnerContract } from './contractService.js'

export class InvoiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export interface ComputedInvoiceItem {
  itemType: 'RENT' | 'ELECTRIC' | 'WATER' | 'SERVICE' | 'ADJUSTMENT' | 'DISCOUNT'
  description: string
  quantity: number
  unitPrice: number
  amount: number
}

export const RECEIVABLE_STATUSES = ['ISSUED', 'PAID'] as const
export const INVOICE_STATUSES = ['DRAFT', 'ISSUED', 'PAID', 'VOID'] as const

function roundVnd(val: number): number {
  return Math.round(val)
}

/**
 * Exact line amount in VND: quantity x unitPrice rounded half-up to a whole dong.
 * Uses integer arithmetic (quantity to 0.001, price to 0.01) so IEEE-754 noise such as
 * 296.0810000000001 x 3500 cannot flip the last dong.
 */
export function lineAmount(quantity: number, unitPrice: number): number {
  if (quantity < 0 || unitPrice < 0) return roundVnd(quantity * unitPrice)
  const milli = BigInt(Math.round(quantity * 1000))
  const cents = BigInt(Math.round(unitPrice * 100))
  return Number((milli * cents + 50_000n) / 100_000n)
}

function periodBounds(periodMonth: string): { periodStart: Date; periodEnd: Date } {
  const [yStr, mStr] = periodMonth.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  const periodStart = new Date(Date.UTC(year, month - 1, 1))
  const periodEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999))
  return { periodStart, periodEnd }
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex')
}

const itemView = { itemType: true, description: true, quantity: true, unitPrice: true, amount: true } as const

// US-062..US-065: Compute invoice line items & total from contract snapshot, readings, rates, fees, adjustments
export async function computeInvoicePreview(landlordId: number, contractId: number, periodMonth: string) {
  const contract = await prisma.contract.findFirst({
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

  const [readings, rates, serviceFees, adjustments] = await Promise.all([
    prisma.utilityReading.findMany({
      where: { roomId: contract.roomId, periodMonth },
      include: { meter: { select: { type: true, meterCode: true, billingMode: true } } },
      orderBy: { id: 'asc' },
    }),
    prisma.utilityRate.findMany({
      where: { houseId, effectiveFrom: { lte: periodEnd } },
      orderBy: [{ effectiveFrom: 'desc' }, { id: 'desc' }],
    }),
    prisma.serviceFee.findMany({
      where: { houseId, effectiveFrom: { lte: periodEnd }, effectiveTo: { gte: periodStart } },
      orderBy: { id: 'asc' },
    }),
    prisma.utilityAdjustment.findMany({
      where: { roomId: contract.roomId, periodMonth },
      orderBy: { id: 'asc' },
    }),
  ])

  const electricRate = rates.find((r) => r.type === 'ELECTRIC')
  const waterRate = rates.find((r) => r.type === 'WATER')

  const items: ComputedInvoiceItem[] = []
  const warnings: string[] = []

  // US-062: Rent from the contract snapshot (never room.monthlyRent)
  const rent = roundVnd(contract.monthlyRent)
  items.push({
    itemType: 'RENT',
    description: `Tiền thuê phòng ${contract.room.roomNumber} (${periodMonth})`,
    quantity: 1,
    unitPrice: rent,
    amount: rent,
  })

  // US-063: Electric
  const electricReadings = readings.filter((r) => r.meter.type === 'ELECTRIC')
  if (electricReadings.length === 0) {
    warnings.push(`Chưa có chỉ số điện kỳ ${periodMonth}; hóa đơn chưa gồm tiền điện`)
  } else {
    const unitPrice = Number(electricRate?.price ?? 0)
    if (!electricRate) warnings.push('Chưa cấu hình đơn giá điện; tiền điện đang bằng 0')
    for (const r of electricReadings) {
      items.push({
        itemType: 'ELECTRIC',
        description: r.isReset
          ? `Tiền điện ${r.meter.meterCode} (reset: ${r.currentIndex} kWh)`
          : `Tiền điện ${r.meter.meterCode} (${r.previousIndex} → ${r.currentIndex} kWh)`,
        quantity: r.consumption,
        unitPrice,
        amount: lineAmount(r.consumption, unitPrice),
      })
      if (r.anomalyFlag) {
        warnings.push(`Cảnh báo bất thường điện (${r.meter.meterCode}): ${r.anomalyDetail}`)
      }
    }
  }

  // US-064: Water (METERED or PER_PERSON)
  const waterReadings = readings.filter((r) => r.meter.type === 'WATER')
  const wPrice = Number(waterRate?.price ?? 0)
  if (waterRate?.billingMode === 'PER_PERSON') {
    items.push({
      itemType: 'WATER',
      description: `Tiền nước theo đầu người (${occupantCount} người)`,
      quantity: occupantCount,
      unitPrice: wPrice,
      amount: lineAmount(occupantCount, wPrice),
    })
  } else if (waterReadings.length === 0) {
    warnings.push(`Chưa có chỉ số nước kỳ ${periodMonth}; hóa đơn chưa gồm tiền nước`)
  } else {
    if (!waterRate) warnings.push('Chưa cấu hình đơn giá nước; tiền nước đang bằng 0')
    for (const r of waterReadings) {
      items.push({
        itemType: 'WATER',
        description: `Tiền nước ${r.meter.meterCode} (${r.previousIndex} → ${r.currentIndex} m³)`,
        quantity: r.consumption,
        unitPrice: wPrice,
        amount: lineAmount(r.consumption, wPrice),
      })
    }
  }

  // US-064: Service fees (one line each). HOUSE-unit fees have no official per-room allocation rule,
  // so they are NOT billed automatically (billing the full amount to every room would over-charge).
  for (const fee of serviceFees) {
    if (fee.unit === 'HOUSE') {
      warnings.push(
        `Phí "${fee.name}" tính theo khu trọ nhưng chưa có quy tắc phân bổ cho từng phòng nên chưa được tính; thêm khoản điều chỉnh thủ công nếu cần`,
      )
      continue
    }
    const unitPrice = Number(fee.price)
    const qty = fee.unit === 'PERSON' ? occupantCount : 1
    items.push({
      itemType: 'SERVICE',
      description: `Phí ${fee.name} (${fee.unit === 'PERSON' ? `${qty} người` : 'phòng'})`,
      quantity: qty,
      unitPrice,
      amount: lineAmount(qty, unitPrice),
    })
  }

  // Adjustments / Discounts (US-058)
  for (const adj of adjustments) {
    const rounded = roundVnd(adj.amount)
    items.push({
      itemType: rounded >= 0 ? 'ADJUSTMENT' : 'DISCOUNT',
      description: adj.description,
      quantity: 1,
      unitPrice: rounded,
      amount: rounded,
    })
  }

  // US-065: total is exactly the sum of the lines (discounts are negative lines). Never clamped.
  const totalAmount = items.reduce((sum, i) => sum + i.amount, 0)
  if (totalAmount < 0) {
    warnings.push('Tổng hóa đơn âm do giảm trừ lớn hơn các khoản thu; cần kiểm tra lại trước khi lập hóa đơn')
  }

  return {
    contractId: contract.id,
    roomNumber: contract.room.roomNumber,
    houseName: contract.room.house.name,
    periodMonth,
    periodStart,
    periodEnd,
    occupantCount,
    items,
    totalAmount,
    warnings,
    snapshotData: {
      contractMonthlyRent: contract.monthlyRent,
      electricRate: electricRate ? Number(electricRate.price) : null,
      waterRate: waterRate ? Number(waterRate.price) : null,
      waterBillingMode: waterRate?.billingMode ?? null,
      occupantCount,
      computedAt: new Date().toISOString(),
    },
  }
}

// US-061: Create DRAFT invoice. Serialised per room (row lock) so two concurrent requests
// cannot both create an effective invoice for the same contract + period.
export async function createDraftInvoice(landlordId: number, contractId: number, periodMonth: string) {
  return withOwnerContract(landlordId, contractId, async (tx) => {
    const preview = await computeInvoicePreview(landlordId, contractId, periodMonth)
    if (preview.totalAmount < 0) {
      throw new InvoiceError(409, 'NEGATIVE_INVOICE_TOTAL', 'Tổng hóa đơn âm; hãy kiểm tra các khoản giảm trừ của kỳ này')
    }

    const existing = await tx.invoice.findFirst({
      where: { contractId, periodMonth, status: { not: 'VOID' } },
      select: { invoiceCode: true },
    })
    if (existing) {
      throw new InvoiceError(409, 'DUPLICATE_INVOICE_PERIOD', `Hợp đồng đã có hóa đơn hiệu lực (${existing.invoiceCode}) cho kỳ ${periodMonth}`)
    }

    const invoiceCode = `INV-${periodMonth.replace('-', '')}-${Date.now().toString(36).toUpperCase()}-${crypto.randomInt(1000, 9999)}`
    const created = await tx.invoice.create({
      data: {
        invoiceCode,
        contractId,
        periodMonth,
        periodStart: preview.periodStart,
        periodEnd: preview.periodEnd,
        totalAmount: preview.totalAmount,
        paidAmount: 0,
        status: 'DRAFT',
        snapshot: JSON.stringify(preview.snapshotData),
        items: { create: preview.items },
      },
      include: { items: true },
    })
    return { ...created, warnings: preview.warnings }
  })
}

// US-066: Issue DRAFT -> ISSUED atomically; the conditional update makes a second concurrent issue fail.
export async function issueInvoice(landlordId: number, invoiceId: number) {
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findFirst({
      where: { id: invoiceId, contract: { landlordId } },
      include: { items: true },
    })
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
    const moved = await tx.invoice.updateMany({
      where: { id: inv.id, status: 'DRAFT' },
      data: { status: 'ISSUED', issuedAt, snapshot: frozenSnapshot },
    })
    if (moved.count !== 1) {
      throw new InvoiceError(409, 'INVOICE_IMMUTABLE', 'Hóa đơn vừa được phát hành hoặc thay đổi bởi thao tác khác')
    }
    return tx.invoice.findUniqueOrThrow({ where: { id: inv.id }, include: { items: true } })
  })
}

// Only DRAFT invoices accept extra lines (US-066). Locks the row first so it cannot race with issue.
export async function updateDraftInvoiceAdjustment(
  landlordId: number,
  invoiceId: number,
  description: string,
  amount: number,
) {
  return prisma.$transaction(async (tx) => {
    const exists = await tx.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } }, select: { id: true } })
    if (!exists) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    const locked = await tx.invoice.updateMany({ where: { id: invoiceId, status: 'DRAFT' }, data: { updatedAt: new Date() } })
    if (locked.count !== 1) {
      throw new InvoiceError(409, 'INVOICE_IMMUTABLE', 'Không thể chỉnh sửa hóa đơn đã phát hành hoặc đã hủy')
    }
    const rounded = roundVnd(amount)
    await tx.invoiceItem.create({
      data: {
        invoiceId,
        itemType: rounded >= 0 ? 'ADJUSTMENT' : 'DISCOUNT',
        description: description.trim(),
        quantity: 1,
        unitPrice: rounded,
        amount: rounded,
      },
    })
    const items = await tx.invoiceItem.findMany({ where: { invoiceId } })
    const totalAmount = items.reduce((s, x) => s + x.amount, 0)
    if (totalAmount < 0) {
      throw new InvoiceError(409, 'NEGATIVE_INVOICE_TOTAL', 'Khoản điều chỉnh làm tổng hóa đơn âm')
    }
    return tx.invoice.update({ where: { id: invoiceId }, data: { totalAmount }, include: { items: true } })
  })
}

// US-067: VOID with reason/actor/time. Rows are kept; public share links are revoked in the same transaction.
export async function voidInvoice(landlordId: number, invoiceId: number, reason: string) {
  if (!reason.trim()) throw new InvoiceError(400, 'VOID_REASON_REQUIRED', 'Bắt buộc nhập lý do hủy hóa đơn')
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } } })
    if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    if (inv.status === 'VOID') throw new InvoiceError(409, 'ALREADY_VOID', 'Hóa đơn đã bị hủy trước đó')
    if (inv.paidAmount > 0 || inv.status === 'PAID') {
      throw new InvoiceError(409, 'INVOICE_HAS_PAYMENT', 'Không thể hủy hóa đơn đã ghi nhận thanh toán')
    }

    const now = new Date()
    const moved = await tx.invoice.updateMany({
      where: { id: inv.id, status: inv.status, paidAmount: 0 },
      data: { status: 'VOID', voidReason: reason.trim(), voidedAt: now, voidedBy: landlordId },
    })
    if (moved.count !== 1) {
      throw new InvoiceError(409, 'INVOICE_CHANGED', 'Hóa đơn vừa thay đổi bởi thao tác khác; vui lòng tải lại')
    }
    await tx.invoiceShareToken.updateMany({ where: { invoiceId: inv.id, revokedAt: null }, data: { revokedAt: now } })
    return tx.invoice.findUniqueOrThrow({ where: { id: inv.id }, include: { items: true } })
  })
}

export interface OwnerInvoiceFilters {
  periodMonth?: string
  houseId?: number
  status?: (typeof INVOICE_STATUSES)[number]
  page?: number
  limit?: number
}

// US-070: Owner list with filters, pagination and receivable statistics.
// Statistics only count issued receivables (ISSUED/PAID): drafts are not debt and voided invoices are cancelled.
export async function listOwnerInvoices(landlordId: number, filters: OwnerInvoiceFilters) {
  const page = Math.max(1, filters.page ?? 1)
  const limit = Math.min(50, Math.max(1, filters.limit ?? 10))
  const scope: Prisma.InvoiceWhereInput = {
    contract: { landlordId, ...(filters.houseId ? { room: { houseId: filters.houseId } } : {}) },
    ...(filters.periodMonth ? { periodMonth: filters.periodMonth } : {}),
  }
  const where: Prisma.InvoiceWhereInput = { ...scope, ...(filters.status ? { status: filters.status } : {}) }
  const statsStatuses = filters.status
    ? RECEIVABLE_STATUSES.filter((s) => s === filters.status)
    : [...RECEIVABLE_STATUSES]

  const [total, rows, receivable] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({
      where,
      include: {
        items: true,
        contract: {
          select: {
            id: true,
            tenantId: true,
            room: { select: { roomNumber: true, house: { select: { id: true, name: true } } } },
          },
        },
      },
      orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    statsStatuses.length === 0
      ? Promise.resolve([] as { totalAmount: number; paidAmount: number }[])
      : prisma.invoice.findMany({
          where: { ...scope, status: { in: statsStatuses } },
          select: { totalAmount: true, paidAmount: true },
        }),
  ])

  const totalBilled = receivable.reduce((s, r) => s + r.totalAmount, 0)
  const totalPaid = receivable.reduce((s, r) => s + r.paidAmount, 0)

  return {
    items: rows,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    stats: { totalBilled, totalPaid, totalUnpaid: Math.max(0, totalBilled - totalPaid) },
  }
}

// US-068: Tenant (or co-occupant) sees only issued invoices of their own contracts, with an explicit field whitelist.
export async function listTenantInvoices(tenantId: number) {
  return prisma.invoice.findMany({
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
      contract: {
        select: { id: true, room: { select: { roomNumber: true, house: { select: { name: true, address: true } } } } },
      },
    },
    orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
  })
}

// US-069: Create & revoke high-entropy share links; public lookup hides PII and internal ids.
export async function createInvoiceShareLink(landlordId: number, invoiceId: number, ttlHours = 72) {
  const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } } })
  if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
  if (inv.status === 'DRAFT') throw new InvoiceError(409, 'INVOICE_NOT_ISSUED', 'Chỉ chia sẻ hóa đơn đã phát hành')
  if (inv.status === 'VOID') throw new InvoiceError(409, 'INVOICE_VOID', 'Không thể chia sẻ hóa đơn đã hủy')

  const rawToken = crypto.randomBytes(32).toString('hex') // 256-bit entropy
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000)
  const record = await prisma.invoiceShareToken.create({
    data: { invoiceId: inv.id, tokenHash: hashToken(rawToken), expiresAt, createdBy: landlordId },
  })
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

  return {
    invoiceCode: inv.invoiceCode,
    periodMonth: inv.periodMonth,
    status: inv.status,
    roomNumber: inv.contract.room.roomNumber,
    houseName: inv.contract.room.house.name,
    items: inv.items,
    totalAmount: inv.totalAmount,
    paidAmount: inv.paidAmount,
    remainingAmount: Math.max(0, inv.totalAmount - inv.paidAmount),
    issuedAt: inv.issuedAt,
    expiresAt: tokenRow.expiresAt,
  }
}
