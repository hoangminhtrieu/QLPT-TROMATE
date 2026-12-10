import crypto from 'node:crypto'
import { prisma } from '../index.js'
import { tenantScope } from './contractService.js'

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

function roundVnd(val: number): number {
  return Math.round(val)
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

  // US-062: Rent from contract snapshot (not room.monthlyRent)
  items.push({
    itemType: 'RENT',
    description: `Tiền thuê phòng ${contract.room.roomNumber} (${periodMonth})`,
    quantity: 1,
    unitPrice: roundVnd(contract.monthlyRent),
    amount: roundVnd(contract.monthlyRent),
  })

  // US-063: Electric
  const electricReadings = readings.filter((r) => r.meter.type === 'ELECTRIC')
  if (electricReadings.length === 0) {
    warnings.push(`Chưa có chỉ số điện kỳ ${periodMonth}`)
  } else {
    const unitPrice = Number(electricRate?.price ?? 0)
    if (!electricRate) warnings.push('Chưa cấu hình đơn giá điện')
    for (const r of electricReadings) {
      const amount = roundVnd(r.consumption * unitPrice)
      items.push({
        itemType: 'ELECTRIC',
        description: r.isReset
          ? `Tiền điện ${r.meter.meterCode} (reset: ${r.currentIndex} kWh)`
          : `Tiền điện ${r.meter.meterCode} (${r.previousIndex} → ${r.currentIndex} kWh)`,
        quantity: r.consumption,
        unitPrice,
        amount,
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
    const amount = roundVnd(occupantCount * wPrice)
    items.push({
      itemType: 'WATER',
      description: `Tiền nước theo đầu người (${occupantCount} người)`,
      quantity: occupantCount,
      unitPrice: wPrice,
      amount,
    })
  } else if (waterReadings.length === 0) {
    warnings.push(`Chưa có chỉ số nước kỳ ${periodMonth}`)
  } else {
    if (!waterRate) warnings.push('Chưa cấu hình đơn giá nước')
    for (const r of waterReadings) {
      const amount = roundVnd(r.consumption * wPrice)
      items.push({
        itemType: 'WATER',
        description: `Tiền nước ${r.meter.meterCode} (${r.previousIndex} → ${r.currentIndex} m³)`,
        quantity: r.consumption,
        unitPrice: wPrice,
        amount,
      })
    }
  }

  // US-064: Service fees
  for (const fee of serviceFees) {
    const unitPrice = Number(fee.price)
    const qty = fee.unit === 'PERSON' ? occupantCount : 1
    items.push({
      itemType: 'SERVICE',
      description: `Phí ${fee.name} (${fee.unit === 'PERSON' ? `${qty} người` : 'phòng'})`,
      quantity: qty,
      unitPrice,
      amount: roundVnd(qty * unitPrice),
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

  const totalAmount = Math.max(0, roundVnd(items.reduce((sum, i) => sum + i.amount, 0)))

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

// US-061: Create DRAFT invoice (no duplicate active/draft invoice for contract + periodMonth)
export async function createDraftInvoice(landlordId: number, contractId: number, periodMonth: string) {
  const preview = await computeInvoicePreview(landlordId, contractId, periodMonth)

  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findFirst({
      where: {
        contractId,
        periodMonth,
        status: { not: 'VOID' },
      },
    })
    if (existing) {
      throw new InvoiceError(409, 'DUPLICATE_INVOICE_PERIOD', `Hợp đồng đã có hóa đơn hiệu lực (${existing.invoiceCode}) cho kỳ ${periodMonth}`)
    }

    const codeSuffix = `${Date.now().toString(36).toUpperCase()}-${crypto.randomInt(100, 999)}`
    const invoiceCode = `INV-${periodMonth.replace('-', '')}-${codeSuffix}`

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
        items: {
          create: preview.items.map((i) => ({
            itemType: i.itemType,
            description: i.description,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            amount: i.amount,
          })),
        },
      },
      include: { items: true },
    })
    return created
  })
}

// US-066: Issue DRAFT -> ISSUED atomically with frozen snapshot (immutable afterwards)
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

    const frozenSnapshot = JSON.stringify({
      previousSnapshot: inv.snapshot ? JSON.parse(inv.snapshot) : null,
      items: inv.items,
      totalAmount: inv.totalAmount,
      issuedAt: new Date().toISOString(),
    })

    return tx.invoice.update({
      where: { id: inv.id },
      data: {
        status: 'ISSUED',
        issuedAt: new Date(),
        snapshot: frozenSnapshot,
      },
      include: { items: true },
    })
  })
}

// Prevent silent edits to issued/voided invoices (US-066)
export async function updateDraftInvoiceAdjustment(
  landlordId: number,
  invoiceId: number,
  description: string,
  amount: number,
) {
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findFirst({
      where: { id: invoiceId, contract: { landlordId } },
      include: { items: true },
    })
    if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    if (inv.status !== 'DRAFT') {
      throw new InvoiceError(409, 'INVOICE_IMMUTABLE', 'Không thể chỉnh sửa hóa đơn đã phát hành hoặc đã hủy')
    }
    const rounded = roundVnd(amount)
    await tx.invoiceItem.create({
      data: {
        invoiceId: inv.id,
        itemType: rounded >= 0 ? 'ADJUSTMENT' : 'DISCOUNT',
        description: description.trim(),
        quantity: 1,
        unitPrice: rounded,
        amount: rounded,
      },
    })
    const items = await tx.invoiceItem.findMany({ where: { invoiceId: inv.id } })
    const totalAmount = Math.max(0, roundVnd(items.reduce((s, x) => s + x.amount, 0)))
    return tx.invoice.update({
      where: { id: inv.id },
      data: { totalAmount },
      include: { items: true },
    })
  })
}

// US-067: VOID invoice with reason, actor, timestamp (never delete financial record)
export async function voidInvoice(landlordId: number, invoiceId: number, reason: string) {
  if (!reason.trim()) throw new InvoiceError(400, 'VOID_REASON_REQUIRED', 'Bắt buộc nhập lý do hủy hóa đơn')
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findFirst({
      where: { id: invoiceId, contract: { landlordId } },
    })
    if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
    if (inv.status === 'VOID') throw new InvoiceError(409, 'ALREADY_VOID', 'Hóa đơn đã bị hủy trước đó')
    if (inv.paidAmount > 0 || inv.status === 'PAID') {
      throw new InvoiceError(409, 'INVOICE_HAS_PAYMENT', 'Không thể hủy hóa đơn đã ghi nhận thanh toán')
    }

    return tx.invoice.update({
      where: { id: inv.id },
      data: {
        status: 'VOID',
        voidReason: reason.trim(),
        voidedAt: new Date(),
        voidedBy: landlordId,
      },
      include: { items: true },
    })
  })
}

// US-070: Owner list with filters (periodMonth, houseId, status), pagination, and stats
export async function listOwnerInvoices(
  landlordId: number,
  filters: { periodMonth?: string; houseId?: number; status?: string; page?: number; limit?: number },
) {
  const page = Math.max(1, filters.page ?? 1)
  const limit = Math.min(50, Math.max(1, filters.limit ?? 10))
  const where: any = {
    contract: {
      landlordId,
      ...(filters.houseId ? { room: { houseId: filters.houseId } } : {}),
    },
    ...(filters.periodMonth ? { periodMonth: filters.periodMonth } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  }

  const [total, rows, activeStats] = await Promise.all([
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
    prisma.invoice.findMany({
      where: { ...where, status: { not: 'VOID' } },
      select: { totalAmount: true, paidAmount: true },
    }),
  ])

  const totalBilled = roundVnd(activeStats.reduce((s, r) => s + r.totalAmount, 0))
  const totalPaid = roundVnd(activeStats.reduce((s, r) => s + r.paidAmount, 0))
  const totalUnpaid = Math.max(0, totalBilled - totalPaid)

  return {
    items: rows,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    stats: { totalBilled, totalPaid, totalUnpaid },
  }
}

// US-068: Tenant view own invoices
export async function listTenantInvoices(tenantId: number) {
  return prisma.invoice.findMany({
    where: {
      status: { not: 'DRAFT' },
      contract: tenantScope(tenantId),
    },
    include: {
      items: true,
      contract: {
        select: {
          id: true,
          room: { select: { roomNumber: true, house: { select: { name: true, address: true } } } },
        },
      },
    },
    orderBy: [{ periodMonth: 'desc' }, { id: 'desc' }],
  })
}

// US-069: Create & revoke high-entropy share link + public lookup hiding PII
export async function createInvoiceShareLink(landlordId: number, invoiceId: number, ttlHours = 72) {
  const inv = await prisma.invoice.findFirst({
    where: { id: invoiceId, contract: { landlordId } },
  })
  if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')
  if (inv.status === 'DRAFT') {
    throw new InvoiceError(409, 'INVOICE_NOT_ISSUED', 'Chỉ chia sẻ hóa đơn đã phát hành')
  }

  const rawToken = crypto.randomBytes(32).toString('hex') // 256-bit entropy
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000)

  const record = await prisma.invoiceShareToken.create({
    data: {
      invoiceId: inv.id,
      tokenHash: hashToken(rawToken),
      expiresAt,
      createdBy: landlordId,
    },
  })

  return { id: record.id, token: rawToken, expiresAt }
}

export async function revokeInvoiceShareLinks(landlordId: number, invoiceId: number) {
  const inv = await prisma.invoice.findFirst({
    where: { id: invoiceId, contract: { landlordId } },
  })
  if (!inv) throw new InvoiceError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn')

  await prisma.invoiceShareToken.updateMany({
    where: { invoiceId: inv.id, revokedAt: null },
    data: { revokedAt: new Date() },
  })
}

export async function getPublicInvoiceByToken(rawToken: string) {
  if (!rawToken || rawToken.length < 32) {
    throw new InvoiceError(404, 'SHARE_TOKEN_INVALID', 'Liên kết hóa đơn không hợp lệ hoặc đã hết hạn')
  }
  const tokenRow = await prisma.invoiceShareToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: {
      invoice: {
        include: {
          items: { select: { itemType: true, description: true, quantity: true, unitPrice: true, amount: true } },
          contract: { select: { room: { select: { roomNumber: true, house: { select: { name: true } } } } } },
        },
      },
    },
  })

  if (!tokenRow || tokenRow.revokedAt || tokenRow.expiresAt < new Date()) {
    throw new InvoiceError(404, 'SHARE_TOKEN_INVALID', 'Liên kết hóa đơn không hợp lệ hoặc đã hết hạn')
  }

  const inv = tokenRow.invoice
  return {
    invoiceCode: inv.invoiceCode,
    periodMonth: inv.periodMonth,
    status: inv.status,
    roomNumber: inv.contract.room.roomNumber,
    houseName: inv.contract.room.house.name,
    items: inv.items,
    totalAmount: inv.totalAmount,
    paidAmount: inv.paidAmount,
    remainingAmount: Math.max(0, roundVnd(inv.totalAmount - inv.paidAmount)),
    issuedAt: inv.issuedAt,
    expiresAt: tokenRow.expiresAt,
  }
}
