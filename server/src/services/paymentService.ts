import { Prisma } from '@prisma/client'
import { prisma } from '../index.js'
import { tenantScope } from './contractService.js'
import { dec, plainMoney, roundVnd, sumMoney } from '../utils/money.js'
import { buildVietQrPayload } from '../utils/vietqr.js'

export class PaymentError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export const PAYMENT_STATUSES = ['PENDING_VERIFICATION', 'CONFIRMED', 'REJECTED', 'REVERSED'] as const
export const PAYMENT_METHODS = ['BANK_TRANSFER', 'VIETQR', 'CASH'] as const
const PAYABLE_INVOICE_STATUSES = ['ISSUED', 'PARTIALLY_PAID'] as const
const RECEIVABLE_STATUSES = ['ISSUED', 'PARTIALLY_PAID', 'PAID'] as const

const maxAmount = () => dec('9999999999.99')

function parsePositiveVnd(raw: number, fieldLabel = 'Số tiền thanh toán') {
  const rounded = roundVnd(raw)
  if (rounded.lte(0)) {
    throw new PaymentError(400, 'INVALID_AMOUNT', `${fieldLabel} phải lớn hơn 0`)
  }
  if (rounded.gt(maxAmount())) {
    throw new PaymentError(400, 'AMOUNT_OUT_OF_RANGE', `${fieldLabel} vượt giới hạn cho phép`)
  }
  return rounded
}

async function lockInvoice<T>(invoiceId: number, action: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invoiceId} FOR UPDATE`
    return action(tx)
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted })
}

async function recomputeInvoicePaymentState(tx: Prisma.TransactionClient, invoiceId: number) {
  const inv = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId } })
  const confirmedRows = await tx.payment.findMany({
    where: { invoiceId, status: 'CONFIRMED' },
    select: { amount: true },
  })
  const paidAmount = sumMoney(confirmedRows.map((r) => r.amount))
  if (paidAmount.gt(inv.totalAmount)) {
    throw new PaymentError(
      409,
      'OVERPAYMENT_NOT_ALLOWED',
      `Tổng số tiền thanh toán (${paidAmount.toString()} đ) vượt quá tổng hóa đơn (${inv.totalAmount.toString()} đ)`,
    )
  }
  const remainingAmount = inv.totalAmount.minus(paidAmount)
  const nextStatus = paidAmount.eq(0)
    ? 'ISSUED'
    : remainingAmount.eq(0)
      ? 'PAID'
      : 'PARTIALLY_PAID'

  const updated = await tx.invoice.update({
    where: { id: invoiceId },
    data: { paidAmount, status: nextStatus },
  })
  return { invoice: updated, paidAmount, remainingAmount }
}

// US-071: Generate VietQR payload for an unpaid/partially paid invoice (owner or tenant/co-occupant).
// IMPORTANT: Generating/viewing VietQR NEVER marks an invoice PAID or creates a CONFIRMED payment.
export async function getInvoiceVietQr(userId: number, roles: string[], invoiceId: number) {
  const inv = await prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      OR: [
        ...(roles.includes('LANDLORD') ? [{ contract: { landlordId: userId } }] : []),
        { contract: tenantScope(userId) },
      ],
    },
    include: {
      contract: {
        select: {
          room: {
            select: {
              roomNumber: true,
              house: { select: { id: true, name: true, bankCode: true, bankAccountNo: true } },
            },
          },
        },
      },
    },
  })

  if (!inv) throw new PaymentError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn thuộc quyền truy cập của bạn')
  if (inv.status === 'DRAFT' || inv.status === 'VOID') {
    throw new PaymentError(409, 'INVOICE_NOT_PAYABLE', 'Chỉ tạo mã VietQR cho hóa đơn đã phát hành và chưa bị hủy')
  }
  const remaining = inv.totalAmount.minus(inv.paidAmount)
  if (remaining.lte(0) || inv.status === 'PAID') {
    throw new PaymentError(409, 'INVOICE_ALREADY_PAID', 'Hóa đơn này đã được thanh toán đủ')
  }

  const house = inv.contract.room.house
  if (!house.bankCode || !house.bankAccountNo) {
    throw new PaymentError(
      409,
      'BANK_ACCOUNT_NOT_CONFIGURED',
      'Khu trọ chưa cấu hình mã ngân hàng (BIN) và số tài khoản thụ hưởng; vui lòng cập nhật tại Quản lý khu trọ',
    )
  }

  const amountVnd = roundVnd(remaining)
  let qr
  try {
    qr = buildVietQrPayload({
      bankCode: house.bankCode,
      bankAccountNo: house.bankAccountNo,
      amount: amountVnd.toFixed(0),
      reference: inv.invoiceCode,
    })
  } catch (err) {
    throw new PaymentError(409, 'INVALID_BANK_DATA', err instanceof Error ? err.message : 'Dữ liệu ngân hàng không hợp lệ')
  }

  return plainMoney({
    invoiceId: inv.id,
    invoiceCode: inv.invoiceCode,
    periodMonth: inv.periodMonth,
    houseName: house.name,
    roomNumber: inv.contract.room.roomNumber,
    bankCode: qr.bankCode,
    bankAccountNo: qr.bankAccountNo,
    totalAmount: inv.totalAmount,
    paidAmount: inv.paidAmount,
    remainingAmount: remaining,
    amount: amountVnd,
    reference: qr.reference,
    qrPayload: qr.payload,
    generatedAt: new Date().toISOString(),
    note: 'Tạo mã VietQR chỉ hỗ trợ chuyển khoản, không tự động xác nhận đã thanh toán.',
  })
}

// US-073: Tenant submits a transfer report -> creates PENDING_VERIFICATION only, NEVER PAID.
export async function submitTenantPaymentReport(
  tenantId: number,
  invoiceId: number,
  input: { amount: number; bankReference?: string; paymentDate?: Date; note?: string },
) {
  const amount = parsePositiveVnd(input.amount)
  const bankReference = input.bankReference?.trim() || null

  return lockInvoice(invoiceId, async (tx) => {
    const inv = await tx.invoice.findFirst({
      where: { id: invoiceId, contract: tenantScope(tenantId) },
    })
    if (!inv) throw new PaymentError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn thuộc hợp đồng của bạn')
    if (!PAYABLE_INVOICE_STATUSES.includes(inv.status as (typeof PAYABLE_INVOICE_STATUSES)[number])) {
      throw new PaymentError(409, 'INVOICE_NOT_PAYABLE', 'Hóa đơn không ở trạng thái chờ thanh toán')
    }
    const remaining = inv.totalAmount.minus(inv.paidAmount)
    if (amount.gt(remaining)) {
      throw new PaymentError(
        409,
        'OVERPAYMENT_NOT_ALLOWED',
        `Số tiền báo chuyển (${amount.toString()} đ) vượt quá số dư còn nợ (${remaining.toString()} đ)`,
      )
    }

    if (bankReference) {
      const dup = await tx.payment.findFirst({
        where: { invoiceId, bankReference, status: { in: ['PENDING_VERIFICATION', 'CONFIRMED'] } },
        select: { id: true },
      })
      if (dup) {
        throw new PaymentError(409, 'DUPLICATE_BANK_REFERENCE', `Mã tham chiếu giao dịch "${bankReference}" đã tồn tại cho hóa đơn này`)
      }
    }

    const created = await tx.payment.create({
      data: {
        invoiceId,
        amount,
        paymentMethod: 'VIETQR',
        paymentDate: input.paymentDate ?? new Date(),
        bankReference,
        note: input.note?.trim() || null,
        submittedBy: tenantId,
        confirmed: false,
        confirmedBy: null,
        confirmedAt: null,
        status: 'PENDING_VERIFICATION',
      },
    })

    return plainMoney(created)
  })
}

// US-074 & US-075: Landlord confirms an existing PENDING_VERIFICATION payment atomically.
export async function confirmOwnerPayment(
  landlordId: number,
  paymentId: number,
  input: { bankReference?: string; paymentDate?: Date; amount?: number; note?: string } = {},
) {
  const lookup = await prisma.payment.findFirst({
    where: { id: paymentId, invoice: { contract: { landlordId } } },
    select: { invoiceId: true },
  })
  if (!lookup) throw new PaymentError(404, 'PAYMENT_NOT_FOUND', 'Không tìm thấy giao dịch thuộc quyền quản lý')

  return lockInvoice(lookup.invoiceId, async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { id: paymentId, invoice: { contract: { landlordId } } },
      include: { invoice: true },
    })
    if (!payment) throw new PaymentError(404, 'PAYMENT_NOT_FOUND', 'Không tìm thấy giao dịch thuộc quyền quản lý')
    if (payment.status === 'CONFIRMED' || payment.confirmed) {
      throw new PaymentError(409, 'PAYMENT_ALREADY_CONFIRMED', 'Giao dịch này đã được xác nhận trước đó; không xác nhận hai lần')
    }
    if (payment.status !== 'PENDING_VERIFICATION') {
      throw new PaymentError(409, 'PAYMENT_NOT_PENDING', 'Chỉ có thể xác nhận giao dịch đang ở trạng thái chờ đối soát (PENDING_VERIFICATION)')
    }
    if (!PAYABLE_INVOICE_STATUSES.includes(payment.invoice.status as (typeof PAYABLE_INVOICE_STATUSES)[number])) {
      throw new PaymentError(409, 'INVOICE_NOT_PAYABLE', 'Hóa đơn không ở trạng thái cho phép ghi nhận thanh toán')
    }

    const verifiedAmount = input.amount !== undefined ? parsePositiveVnd(input.amount) : dec(payment.amount)
    const bankReference = input.bankReference?.trim() || payment.bankReference || null

    if (bankReference) {
      const dup = await tx.payment.findFirst({
        where: { invoiceId: payment.invoiceId, bankReference, status: 'CONFIRMED', id: { not: payment.id } },
        select: { id: true },
      })
      if (dup) {
        throw new PaymentError(409, 'DUPLICATE_BANK_REFERENCE', `Mã tham chiếu "${bankReference}" đã được xác nhận ở một giao dịch khác`)
      }
    }

    const now = new Date()
    const moved = await tx.payment.updateMany({
      where: { id: payment.id, status: 'PENDING_VERIFICATION', confirmed: false },
      data: {
        amount: verifiedAmount,
        bankReference,
        paymentDate: input.paymentDate ?? payment.paymentDate ?? now,
        note: input.note !== undefined ? input.note.trim() || null : payment.note,
        confirmed: true,
        confirmedBy: landlordId,
        confirmedAt: now,
        status: 'CONFIRMED',
      },
    })
    if (moved.count !== 1) {
      throw new PaymentError(409, 'PAYMENT_ALREADY_CONFIRMED', 'Giao dịch vừa được xử lý bởi thao tác khác')
    }

    const state = await recomputeInvoicePaymentState(tx, payment.invoiceId)
    await tx.auditLog.create({
      data: {
        userId: landlordId,
        action: 'PAYMENT_CONFIRMED',
        resource: 'payment',
        resourceId: payment.id,
        changes: JSON.stringify({
          invoiceId: payment.invoiceId,
          amount: verifiedAmount.toString(),
          bankReference,
          invoiceStatus: state.invoice.status,
          paidAmount: state.paidAmount.toString(),
          remainingAmount: state.remainingAmount.toString(),
        }),
      },
    })

    const updatedPayment = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } })
    return plainMoney({
      payment: updatedPayment,
      invoice: {
        id: state.invoice.id,
        invoiceCode: state.invoice.invoiceCode,
        status: state.invoice.status,
        totalAmount: state.invoice.totalAmount,
        paidAmount: state.paidAmount,
        remainingAmount: state.remainingAmount,
      },
    })
  })
}

// US-074 & US-075: Landlord records & confirms a direct payment (full or partial) atomically.
export async function recordOwnerDirectPayment(
  landlordId: number,
  invoiceId: number,
  input: { amount: number; paymentMethod: (typeof PAYMENT_METHODS)[number]; bankReference?: string; paymentDate?: Date; note?: string },
) {
  const amount = parsePositiveVnd(input.amount)
  const bankReference = input.bankReference?.trim() || null

  return lockInvoice(invoiceId, async (tx) => {
    const inv = await tx.invoice.findFirst({ where: { id: invoiceId, contract: { landlordId } } })
    if (!inv) throw new PaymentError(404, 'INVOICE_NOT_FOUND', 'Không tìm thấy hóa đơn thuộc quyền quản lý')
    if (!PAYABLE_INVOICE_STATUSES.includes(inv.status as (typeof PAYABLE_INVOICE_STATUSES)[number])) {
      throw new PaymentError(409, 'INVOICE_NOT_PAYABLE', 'Chỉ ghi nhận thanh toán cho hóa đơn ISSUED hoặc PARTIALLY_PAID')
    }

    if (bankReference) {
      const dup = await tx.payment.findFirst({
        where: { invoiceId, bankReference, status: 'CONFIRMED' },
        select: { id: true },
      })
      if (dup) {
        throw new PaymentError(409, 'DUPLICATE_BANK_REFERENCE', `Mã tham chiếu "${bankReference}" đã tồn tại trên hóa đơn này`)
      }
    }

    const now = new Date()
    const created = await tx.payment.create({
      data: {
        invoiceId,
        amount,
        paymentMethod: input.paymentMethod,
        paymentDate: input.paymentDate ?? now,
        bankReference,
        note: input.note?.trim() || null,
        submittedBy: landlordId,
        confirmed: true,
        confirmedBy: landlordId,
        confirmedAt: now,
        status: 'CONFIRMED',
      },
    })

    const state = await recomputeInvoicePaymentState(tx, invoiceId)
    await tx.auditLog.create({
      data: {
        userId: landlordId,
        action: 'PAYMENT_CONFIRMED',
        resource: 'payment',
        resourceId: created.id,
        changes: JSON.stringify({
          direct: true,
          invoiceId,
          amount: amount.toString(),
          bankReference,
          invoiceStatus: state.invoice.status,
          paidAmount: state.paidAmount.toString(),
          remainingAmount: state.remainingAmount.toString(),
        }),
      },
    })

    return plainMoney({
      payment: created,
      invoice: {
        id: state.invoice.id,
        invoiceCode: state.invoice.invoiceCode,
        status: state.invoice.status,
        totalAmount: state.invoice.totalAmount,
        paidAmount: state.paidAmount,
        remainingAmount: state.remainingAmount,
      },
    })
  })
}

// Reject a pending tenant transfer report (no change to paidAmount)
export async function rejectOwnerPayment(landlordId: number, paymentId: number, reason: string) {
  if (!reason.trim()) throw new PaymentError(400, 'REASON_REQUIRED', 'Bắt buộc nhập lý do từ chối giao dịch')
  const lookup = await prisma.payment.findFirst({
    where: { id: paymentId, invoice: { contract: { landlordId } } },
    select: { invoiceId: true },
  })
  if (!lookup) throw new PaymentError(404, 'PAYMENT_NOT_FOUND', 'Không tìm thấy giao dịch thuộc quyền quản lý')

  return lockInvoice(lookup.invoiceId, async (tx) => {
    const moved = await tx.payment.updateMany({
      where: { id: paymentId, status: 'PENDING_VERIFICATION', confirmed: false },
      data: { status: 'REJECTED', reversalReason: reason.trim(), reversedBy: landlordId, reversedAt: new Date() },
    })
    if (moved.count !== 1) {
      throw new PaymentError(409, 'PAYMENT_NOT_PENDING', 'Chỉ từ chối được giao dịch đang chờ đối soát')
    }
    await tx.auditLog.create({
      data: { userId: landlordId, action: 'PAYMENT_REJECTED', resource: 'payment', resourceId: paymentId, changes: JSON.stringify({ reason: reason.trim() }) },
    })
    return plainMoney(await tx.payment.findUniqueOrThrow({ where: { id: paymentId } }))
  })
}

// US-076: Reverse a CONFIRMED payment with mandatory reason & audit trail, recalculating invoice paidAmount & status.
export async function reverseOwnerPayment(landlordId: number, paymentId: number, reason: string) {
  if (!reason.trim()) throw new PaymentError(400, 'REASON_REQUIRED', 'Bắt buộc nhập lý do hủy/đảo giao dịch')
  const lookup = await prisma.payment.findFirst({
    where: { id: paymentId, invoice: { contract: { landlordId } } },
    select: { invoiceId: true },
  })
  if (!lookup) throw new PaymentError(404, 'PAYMENT_NOT_FOUND', 'Không tìm thấy giao dịch thuộc quyền quản lý')

  return lockInvoice(lookup.invoiceId, async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { id: paymentId, invoice: { contract: { landlordId } } },
      include: { invoice: true },
    })
    if (!payment) throw new PaymentError(404, 'PAYMENT_NOT_FOUND', 'Không tìm thấy giao dịch thuộc quyền quản lý')
    if (payment.status !== 'CONFIRMED') {
      throw new PaymentError(409, 'PAYMENT_NOT_REVERSIBLE', 'Chỉ hủy/đảo được giao dịch đã xác nhận (CONFIRMED)')
    }

    const previousPaid = payment.invoice.paidAmount
    const now = new Date()
    const moved = await tx.payment.updateMany({
      where: { id: payment.id, status: 'CONFIRMED' },
      data: {
        status: 'REVERSED',
        confirmed: false,
        reversedBy: landlordId,
        reversedAt: now,
        reversalReason: reason.trim(),
      },
    })
    if (moved.count !== 1) {
      throw new PaymentError(409, 'PAYMENT_NOT_REVERSIBLE', 'Giao dịch vừa thay đổi bởi thao tác khác')
    }

    const state = await recomputeInvoicePaymentState(tx, payment.invoiceId)
    await tx.auditLog.create({
      data: {
        userId: landlordId,
        action: 'PAYMENT_REVERSED',
        resource: 'payment',
        resourceId: payment.id,
        changes: JSON.stringify({
          invoiceId: payment.invoiceId,
          amount: payment.amount.toString(),
          reason: reason.trim(),
          previousPaidAmount: previousPaid.toString(),
          newPaidAmount: state.paidAmount.toString(),
          newInvoiceStatus: state.invoice.status,
        }),
      },
    })

    const updatedPayment = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } })
    return plainMoney({
      payment: updatedPayment,
      invoice: {
        id: state.invoice.id,
        invoiceCode: state.invoice.invoiceCode,
        status: state.invoice.status,
        totalAmount: state.invoice.totalAmount,
        paidAmount: state.paidAmount,
        remainingAmount: state.remainingAmount,
      },
    })
  })
}

// US-077: Owner reconciliation list with filters (status, invoiceId, houseId, unreconciled, date range)
export async function listOwnerPayments(
  landlordId: number,
  filters: {
    status?: (typeof PAYMENT_STATUSES)[number]
    invoiceId?: number
    houseId?: number
    unreconciled?: boolean
    fromDate?: Date
    toDate?: Date
    page?: number
    limit?: number
  },
) {
  const page = Math.max(1, filters.page ?? 1)
  const limit = Math.min(50, Math.max(1, filters.limit ?? 20))
  const effectiveStatus = filters.unreconciled ? 'PENDING_VERIFICATION' : filters.status

  const where: Prisma.PaymentWhereInput = {
    invoice: {
      contract: {
        landlordId,
        ...(filters.houseId ? { room: { houseId: filters.houseId } } : {}),
      },
    },
    ...(filters.invoiceId ? { invoiceId: filters.invoiceId } : {}),
    ...(effectiveStatus ? { status: effectiveStatus } : {}),
    ...(filters.fromDate || filters.toDate
      ? {
          createdAt: {
            ...(filters.fromDate ? { gte: filters.fromDate } : {}),
            ...(filters.toDate ? { lte: filters.toDate } : {}),
          },
        }
      : {}),
  }

  const [total, rows, pendingCount] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      include: {
        invoice: {
          select: {
            id: true,
            invoiceCode: true,
            periodMonth: true,
            totalAmount: true,
            paidAmount: true,
            status: true,
            contract: {
              select: {
                room: { select: { roomNumber: true, house: { select: { id: true, name: true } } } },
              },
            },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.payment.count({
      where: {
        status: 'PENDING_VERIFICATION',
        invoice: { contract: { landlordId, ...(filters.houseId ? { room: { houseId: filters.houseId } } : {}) } },
      },
    }),
  ])

  return plainMoney({
    items: rows,
    pendingCount,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  })
}

// Tenant list own payment reports/history
export async function listTenantPayments(tenantId: number, invoiceId?: number) {
  const rows = await prisma.payment.findMany({
    where: {
      ...(invoiceId ? { invoiceId } : {}),
      invoice: { contract: tenantScope(tenantId) },
    },
    select: {
      id: true,
      invoiceId: true,
      amount: true,
      paymentMethod: true,
      paymentDate: true,
      bankReference: true,
      note: true,
      status: true,
      confirmedAt: true,
      reversedAt: true,
      reversalReason: true,
      createdAt: true,
      invoice: { select: { invoiceCode: true, periodMonth: true, status: true, totalAmount: true, paidAmount: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  })
  return plainMoney(rows)
}

// US-079: Reminder settings & duplicate-safe trigger
export async function getReminderSettings(landlordId: number) {
  const row = await prisma.paymentReminderSetting.findUnique({ where: { landlordId } })
  if (!row) return { landlordId, enabled: false, daysBeforeDue: 3, minAmount: 0 }
  return plainMoney(row)
}

export async function saveReminderSettings(
  landlordId: number,
  input: { enabled: boolean; daysBeforeDue: number; minAmount: number },
) {
  const minAmount = roundVnd(input.minAmount)
  if (minAmount.isNegative() || minAmount.gt(maxAmount())) {
    throw new PaymentError(400, 'INVALID_AMOUNT', 'Số tiền tối thiểu không hợp lệ')
  }
  const saved = await prisma.paymentReminderSetting.upsert({
    where: { landlordId },
    create: { landlordId, enabled: input.enabled, daysBeforeDue: input.daysBeforeDue, minAmount },
    update: { enabled: input.enabled, daysBeforeDue: input.daysBeforeDue, minAmount },
  })
  return plainMoney(saved)
}

export async function runUnpaidReminders(landlordId: number, periodMonth?: string) {
  const setting = await prisma.paymentReminderSetting.findUnique({ where: { landlordId } })
  if (!setting || !setting.enabled) {
    throw new PaymentError(409, 'REMINDERS_DISABLED', 'Nhắc thanh toán đang tắt; hãy bật cấu hình nhắc trước khi gửi')
  }

  const invoices = await prisma.invoice.findMany({
    where: {
      status: { in: [...PAYABLE_INVOICE_STATUSES] },
      ...(periodMonth ? { periodMonth } : {}),
      contract: { landlordId },
    },
    include: {
      contract: { select: { room: { select: { roomNumber: true, house: { select: { name: true } } } } } },
    },
    orderBy: { id: 'asc' },
  })

  const sentItems: { invoiceId: number; invoiceCode: string; periodMonth: string; remainingAmount: Prisma.Decimal; roomNumber: string; houseName: string }[] = []
  let skippedDuplicates = 0
  let skippedBelowThreshold = 0

  for (const inv of invoices) {
    const remaining = inv.totalAmount.minus(inv.paidAmount)
    if (remaining.lte(0) || remaining.lt(setting.minAmount)) {
      skippedBelowThreshold++
      continue
    }
    try {
      await prisma.paymentReminderLog.create({
        data: {
          invoiceId: inv.id,
          landlordId,
          periodMonth: inv.periodMonth,
          remainingAmount: remaining,
        },
      })
      sentItems.push({
        invoiceId: inv.id,
        invoiceCode: inv.invoiceCode,
        periodMonth: inv.periodMonth,
        remainingAmount: remaining,
        roomNumber: inv.contract.room.roomNumber,
        houseName: inv.contract.room.house.name,
      })
    } catch (err: any) {
      if (err?.code === 'P2002') {
        skippedDuplicates++
      } else {
        throw err
      }
    }
  }

  return plainMoney({
    sent: sentItems.length,
    skippedDuplicates,
    skippedBelowThreshold,
    minAmount: setting.minAmount,
    items: sentItems,
  })
}

// US-080: Revenue & debt report strictly from valid CONFIRMED payments and effective receivables.
export async function getOwnerPaymentReport(
  landlordId: number,
  filters: { houseId?: number; fromDate?: Date; toDate?: Date },
) {
  const houseScope = filters.houseId ? { id: filters.houseId, ownerId: landlordId } : { ownerId: landlordId }
  const houses = await prisma.house.findMany({ where: houseScope, select: { id: true, name: true }, orderBy: { id: 'asc' } })
  const houseIds = houses.map((h) => h.id)
  if (houseIds.length === 0) {
    return {
      totalCollected: 0,
      totalBilled: 0,
      totalPaid: 0,
      totalUnpaid: 0,
      confirmedPaymentCount: 0,
      invoiceCount: 0,
      byHouse: [],
    }
  }

  const paymentWhere: Prisma.PaymentWhereInput = {
    status: 'CONFIRMED',
    invoice: { contract: { landlordId, room: { houseId: { in: houseIds } } } },
    ...(filters.fromDate || filters.toDate
      ? {
          confirmedAt: {
            ...(filters.fromDate ? { gte: filters.fromDate } : {}),
            ...(filters.toDate ? { lte: filters.toDate } : {}),
          },
        }
      : {}),
  }

  const invoiceWhere: Prisma.InvoiceWhereInput = {
    status: { in: [...RECEIVABLE_STATUSES] },
    contract: { landlordId, room: { houseId: { in: houseIds } } },
    ...(filters.fromDate || filters.toDate
      ? {
          issuedAt: {
            ...(filters.fromDate ? { gte: filters.fromDate } : {}),
            ...(filters.toDate ? { lte: filters.toDate } : {}),
          },
        }
      : {}),
  }

  const [payments, invoices] = await Promise.all([
    prisma.payment.findMany({
      where: paymentWhere,
      select: { amount: true, invoice: { select: { contract: { select: { room: { select: { houseId: true } } } } } } },
    }),
    prisma.invoice.findMany({
      where: invoiceWhere,
      select: { totalAmount: true, paidAmount: true, contract: { select: { room: { select: { houseId: true } } } } },
    }),
  ])

  const totalCollected = sumMoney(payments.map((p) => p.amount))
  const totalBilled = sumMoney(invoices.map((i) => i.totalAmount))
  const totalPaid = sumMoney(invoices.map((i) => i.paidAmount))
  const totalUnpaid = Prisma.Decimal.max(0, totalBilled.minus(totalPaid))

  const byHouse = houses.map((h) => {
    const hPayments = payments.filter((p) => p.invoice.contract.room.houseId === h.id)
    const hInvoices = invoices.filter((i) => i.contract.room.houseId === h.id)
    const collected = sumMoney(hPayments.map((p) => p.amount))
    const billed = sumMoney(hInvoices.map((i) => i.totalAmount))
    const paid = sumMoney(hInvoices.map((i) => i.paidAmount))
    return {
      houseId: h.id,
      houseName: h.name,
      collected,
      billed,
      paid,
      unpaid: Prisma.Decimal.max(0, billed.minus(paid)),
      confirmedPaymentCount: hPayments.length,
      invoiceCount: hInvoices.length,
    }
  })

  return plainMoney({
    totalCollected,
    totalBilled,
    totalPaid,
    totalUnpaid,
    confirmedPaymentCount: payments.length,
    invoiceCount: invoices.length,
    byHouse,
  })
}
