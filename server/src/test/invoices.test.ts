import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../index.js'
import {
  computeInvoicePreview,
  createDraftInvoice,
  createInvoiceShareLink,
  getPublicInvoiceByToken,
  issueInvoice,
  listOwnerInvoices,
  listTenantInvoices,
  revokeInvoiceShareLinks,
  updateDraftInvoiceAdjustment,
  voidInvoice,
} from '../services/invoiceService.js'

const run = `inv-test-${Date.now()}`
let landlordId: number
let otherLandlordId: number
let tenantId: number
let otherTenantId: number
let houseId: number
let roomId: number
let contractId: number
let invoiceId: number
let shareToken: string

describe('Sprint 07 invoices (US-061..US-070)', () => {
  beforeAll(async () => {
    const [l1, l2, t1, t2] = await Promise.all([
      prisma.user.create({ data: { email: `${run}-l1@test.local`, fullName: 'L1', passwordHash: 'x', roles: JSON.stringify(['LANDLORD']) } }),
      prisma.user.create({ data: { email: `${run}-l2@test.local`, fullName: 'L2', passwordHash: 'x', roles: JSON.stringify(['LANDLORD']) } }),
      prisma.user.create({ data: { email: `${run}-t1@test.local`, fullName: 'T1', passwordHash: 'x', roles: JSON.stringify(['TENANT']) } }),
      prisma.user.create({ data: { email: `${run}-t2@test.local`, fullName: 'T2', passwordHash: 'x', roles: JSON.stringify(['TENANT']) } }),
    ])
    landlordId = l1.id
    otherLandlordId = l2.id
    tenantId = t1.id
    otherTenantId = t2.id

    const house = await prisma.house.create({
      data: { name: `${run}-House`, address: '456 Test', ownerId: landlordId, status: 'ACTIVE' },
    })
    houseId = house.id

    await prisma.utilityRate.create({
      data: { houseId, type: 'ELECTRIC', price: 3500, effectiveFrom: new Date('2026-01-01') },
    })
    await prisma.utilityRate.create({
      data: { houseId, type: 'WATER', price: 15000, effectiveFrom: new Date('2026-01-01'), billingMode: 'METERED' },
    })
    await prisma.serviceFee.create({
      data: {
        houseId,
        name: 'Wifi + Rác',
        unit: 'ROOM',
        price: 100000,
        effectiveFrom: new Date('2026-01-01'),
        effectiveTo: new Date('2026-12-31'),
      },
    })

    // Room has monthlyRent 3,500,000, while contract snapshot is 3,000,000
    const room = await prisma.room.create({ data: { houseId, roomNumber: 'P201', monthlyRent: 3500000 } })
    roomId = room.id

    const contract = await prisma.contract.create({
      data: {
        roomId,
        landlordId,
        tenantId,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
        monthlyRent: 3000000,
        deposit: 3000000,
        status: 'ACTIVE',
      },
    })
    contractId = contract.id

    const eMeter = await prisma.utilityMeter.create({
      data: { houseId, roomId, type: 'ELECTRIC', meterCode: `${run}-E`, startedAt: new Date('2026-01-01') },
    })
    const wMeter = await prisma.utilityMeter.create({
      data: { houseId, roomId, type: 'WATER', meterCode: `${run}-W`, billingMode: 'METERED', startedAt: new Date('2026-01-01') },
    })

    await prisma.utilityReading.create({
      data: {
        meterId: eMeter.id,
        roomId,
        periodMonth: '2026-12',
        previousIndex: 100,
        currentIndex: 150,
        consumption: 50,
        recordedBy: landlordId,
      },
    })
    await prisma.utilityReading.create({
      data: {
        meterId: wMeter.id,
        roomId,
        periodMonth: '2026-12',
        previousIndex: 10,
        currentIndex: 14,
        consumption: 4,
        recordedBy: landlordId,
      },
    })
    await prisma.utilityAdjustment.create({
      data: { roomId, periodMonth: '2026-12', description: 'Giảm trừ khuyến mãi', amount: -50000, createdBy: landlordId },
    })
  })

  afterAll(async () => {
    if (houseId) {
      await prisma.invoice.deleteMany({ where: { contract: { landlordId } } })
      await prisma.contract.deleteMany({ where: { landlordId } })
      await prisma.serviceFee.deleteMany({ where: { houseId } })
      await prisma.utilityRate.deleteMany({ where: { houseId } })
      await prisma.house.deleteMany({ where: { id: houseId } })
    }
    await prisma.user.deleteMany({ where: { email: { startsWith: run } } })
    await prisma.$disconnect()
  })

  it('US-062..US-065: computes rent from contract snapshot, electric, water, service fees, discount, and total', async () => {
    const preview = await computeInvoicePreview(landlordId, contractId, '2026-12')
    // Rent: 3,000,000 (not room's 3,500,000)
    // Electric: 50 * 3,500 = 175,000
    // Water: 4 * 15,000 = 60,000
    // Service: 100,000
    // Discount: -50,000
    // Total = 3,285,000
    expect(preview.totalAmount).toBe(3285000)
    expect(preview.items.find((i) => i.itemType === 'RENT')?.amount).toBe(3000000)
    expect(preview.items.find((i) => i.itemType === 'ELECTRIC')?.amount).toBe(175000)
    expect(preview.items.find((i) => i.itemType === 'WATER')?.amount).toBe(60000)
    expect(preview.items.find((i) => i.itemType === 'SERVICE')?.amount).toBe(100000)
  })

  it('US-061: creates DRAFT invoice with code and prevents duplicate contract+period', async () => {
    const inv = await createDraftInvoice(landlordId, contractId, '2026-12')
    invoiceId = inv.id
    expect(inv.invoiceCode).toMatch(/^INV-202612-/)
    expect(inv.status).toBe('DRAFT')
    expect(inv.paidAmount).toBe(0)

    await expect(
      createDraftInvoice(landlordId, contractId, '2026-12'),
    ).rejects.toMatchObject({ code: 'DUPLICATE_INVOICE_PERIOD' })
  })

  it('US-066: issues DRAFT -> ISSUED with frozen snapshot and blocks silent edits', async () => {
    const issued = await issueInvoice(landlordId, invoiceId)
    expect(issued.status).toBe('ISSUED')
    expect(issued.issuedAt).toBeTruthy()
    expect(issued.snapshot).toContain('3285000')

    await expect(
      updateDraftInvoiceAdjustment(landlordId, invoiceId, 'Sửa lén', 100000),
    ).rejects.toMatchObject({ code: 'INVOICE_IMMUTABLE' })
  })

  it('US-068 & US-069: tenant sees own invoice; public share token hides PII and respects revoke', async () => {
    const tList = await listTenantInvoices(tenantId)
    expect(tList.some((x) => x.id === invoiceId)).toBe(true)

    const otherList = await listTenantInvoices(otherTenantId)
    expect(otherList.length).toBe(0)

    const link = await createInvoiceShareLink(landlordId, invoiceId, 24)
    shareToken = link.token
    expect(shareToken.length).toBe(64)

    const pub = await getPublicInvoiceByToken(shareToken)
    expect(pub.totalAmount).toBe(3285000)
    expect((pub as any).tenantEmail).toBeUndefined()

    await revokeInvoiceShareLinks(landlordId, invoiceId)
    await expect(getPublicInvoiceByToken(shareToken)).rejects.toMatchObject({ code: 'SHARE_TOKEN_INVALID' })
  })

  it('US-070: owner lists with filter, pagination, and stats; unrelated landlord gets empty', async () => {
    const ownerRes = await listOwnerInvoices(landlordId, { periodMonth: '2026-12', houseId, status: 'ISSUED' })
    expect(ownerRes.items.length).toBe(1)
    expect(ownerRes.stats.totalUnpaid).toBe(3285000)

    const otherRes = await listOwnerInvoices(otherLandlordId, { periodMonth: '2026-12' })
    expect(otherRes.items.length).toBe(0)
  })

  it('US-067: voids invoice with reason/actor/time and allows re-creating for same period', async () => {
    const voided = await voidInvoice(landlordId, invoiceId, 'Nhập nhầm kỳ')
    expect(voided.status).toBe('VOID')
    expect(voided.voidReason).toBe('Nhập nhầm kỳ')
    expect(voided.voidedBy).toBe(landlordId)
    expect(voided.voidedAt).toBeTruthy()

    const recreated = await createDraftInvoice(landlordId, contractId, '2026-12')
    expect(recreated.id).not.toBe(invoiceId)
  })
})
