import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../index.js'
import {
  addAdjustment,
  createMeter,
  getPreviousReading,
  getRoomUtilityHistory,
  getTenantContractUtilities,
  recordReading,
  updateMeterThreshold,
} from '../services/utilityService.js'

const run = `util-test-${Date.now()}`
let landlordId: number
let otherLandlordId: number
let tenantId: number
let otherTenantId: number
let collabId: number
let houseId: number
let roomId: number
let otherRoomId: number
let contractId: number
let electricMeterId: number
let waterMeterId: number

describe('Sprint 06 utilities (US-051..US-060)', () => {
  beforeAll(async () => {
    const [landlord, otherLandlord, tenant, otherTenant, collab] = await Promise.all([
      prisma.user.create({ data: { email: `${run}-l1@test.local`, fullName: 'L1', passwordHash: 'x', roles: JSON.stringify(['LANDLORD']) } }),
      prisma.user.create({ data: { email: `${run}-l2@test.local`, fullName: 'L2', passwordHash: 'x', roles: JSON.stringify(['LANDLORD']) } }),
      prisma.user.create({ data: { email: `${run}-t1@test.local`, fullName: 'T1', passwordHash: 'x', roles: JSON.stringify(['TENANT']) } }),
      prisma.user.create({ data: { email: `${run}-t2@test.local`, fullName: 'T2', passwordHash: 'x', roles: JSON.stringify(['TENANT']) } }),
      prisma.user.create({ data: { email: `${run}-c1@test.local`, fullName: 'C1', passwordHash: 'x', roles: JSON.stringify(['COLLABORATOR']) } }),
    ])
    landlordId = landlord.id
    otherLandlordId = otherLandlord.id
    tenantId = tenant.id
    otherTenantId = otherTenant.id
    collabId = collab.id

    const house = await prisma.house.create({
      data: { name: `${run}-House`, address: '123 Test', ownerId: landlordId, status: 'ACTIVE' },
    })
    houseId = house.id

    await prisma.houseCollaborator.create({
      data: { houseId, userId: collabId },
    })

    await prisma.utilityRate.create({
      data: { houseId, type: 'ELECTRIC', price: 3500, effectiveFrom: new Date('2026-01-01') },
    })
    await prisma.utilityRate.create({
      data: { houseId, type: 'WATER', price: 15000, effectiveFrom: new Date('2026-01-01'), billingMode: 'METERED' },
    })

    const r1 = await prisma.room.create({ data: { houseId, roomNumber: 'P101', monthlyRent: 3000000 } })
    const r2 = await prisma.room.create({ data: { houseId, roomNumber: 'P102', monthlyRent: 3200000 } })
    roomId = r1.id
    otherRoomId = r2.id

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
  })

  afterAll(async () => {
    if (houseId) {
      await prisma.contract.deleteMany({ where: { landlordId } })
      await prisma.utilityRate.deleteMany({ where: { houseId } })
      await prisma.house.deleteMany({ where: { id: houseId } })
    }
    await prisma.user.deleteMany({ where: { email: { startsWith: run } } })
    await prisma.$disconnect()
  })

  it('US-051: creates electric meter with unique code per house', async () => {
    const meter = await createMeter(landlordId, {
      roomId,
      type: 'ELECTRIC',
      meterCode: `${run}-E1`,
      startedAt: new Date('2026-01-01'),
    })
    electricMeterId = meter.id
    expect(meter.type).toBe('ELECTRIC')

    await expect(
      createMeter(landlordId, {
        roomId: otherRoomId,
        type: 'ELECTRIC',
        meterCode: `${run}-E1`,
        startedAt: new Date('2026-01-01'),
      }),
    ).rejects.toMatchObject({ code: 'METER_CODE_EXISTS' })
  })

  it('US-052: creates water meter and prevents conflicting water billingMode in same room', async () => {
    const water = await createMeter(landlordId, {
      roomId,
      type: 'WATER',
      meterCode: `${run}-W1`,
      billingMode: 'METERED',
      startedAt: new Date('2026-01-01'),
    })
    waterMeterId = water.id
    expect(water.billingMode).toBe('METERED')

    await expect(
      createMeter(landlordId, {
        roomId,
        type: 'WATER',
        meterCode: `${run}-W2`,
        billingMode: 'PER_PERSON',
        startedAt: new Date('2026-01-01'),
      }),
    ).rejects.toMatchObject({ code: 'WATER_MODE_CONFLICT' })
  })

  it('US-053 & US-054 & US-055: records readings, auto-fetches previous index, rejects duplicate period', async () => {
    const r1 = await recordReading(landlordId, {
      meterId: electricMeterId,
      periodMonth: '2026-10',
      currentIndex: 100,
    })
    expect(r1.consumption).toBe(100)

    const prev = await getPreviousReading(landlordId, roomId, electricMeterId)
    expect(prev.previousIndex).toBe(100)
    expect(prev.sourceReading?.periodMonth).toBe('2026-10')

    await expect(
      recordReading(landlordId, {
        meterId: electricMeterId,
        periodMonth: '2026-10',
        currentIndex: 120,
      }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_PERIOD_READING' })

    const w1 = await recordReading(landlordId, {
      meterId: waterMeterId,
      periodMonth: '2026-10',
      currentIndex: 25,
    })
    expect(w1.recordedBy).toBe(landlordId)
  })

  it('US-056: rejects lower index without reset, allows reset with reason and evidence without negative consumption', async () => {
    await expect(
      recordReading(landlordId, {
        meterId: electricMeterId,
        periodMonth: '2026-11',
        currentIndex: 50,
      }),
    ).rejects.toMatchObject({ code: 'INDEX_LESS_THAN_PREVIOUS' })

    const resetReading = await recordReading(landlordId, {
      meterId: electricMeterId,
      periodMonth: '2026-11',
      currentIndex: 20,
      isReset: true,
      resetReason: 'Thay đồng hồ mới do hỏng màn hình',
      resetEvidence: 'BienBan-2026-11.jpg',
    })
    expect(resetReading.isReset).toBe(true)
    expect(resetReading.consumption).toBe(20)
  })

  it('US-060: flags abnormal consumption increase based on custom threshold', async () => {
    await updateMeterThreshold(landlordId, electricMeterId, 50)
    const spike = await recordReading(landlordId, {
      meterId: electricMeterId,
      periodMonth: '2026-12',
      currentIndex: 100, // consumption 80 vs previous 20 => +300% >= 50%
    })
    expect(spike.anomalyFlag).toBe(true)
    expect(spike.anomalyDetail).toContain('300.0%')
  })

  it('US-057: returns sorted history for owner & authorized collaborator, blocks unrelated landlord', async () => {
    const ownerHist = await getRoomUtilityHistory(landlordId, ['LANDLORD'], roomId)
    expect(ownerHist.readings[0].periodMonth).toBe('2026-12')

    const collabHist = await getRoomUtilityHistory(collabId, ['COLLABORATOR'], roomId)
    expect(collabHist.readings.length).toBeGreaterThan(0)

    await expect(
      getRoomUtilityHistory(otherLandlordId, ['LANDLORD'], roomId),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('US-058: records periodic surcharge and discount adjustments', async () => {
    const surcharge = await addAdjustment(landlordId, {
      roomId,
      periodMonth: '2026-12',
      description: 'Phí vệ sinh phát sinh',
      amount: 50000,
    })
    const discount = await addAdjustment(landlordId, {
      roomId,
      periodMonth: '2026-12',
      description: 'Giảm trừ sự cố mất nước',
      amount: -30000,
    })
    expect(surcharge.amount).toBe(50000)
    expect(discount.amount).toBe(-30000)
  })

  it('US-059: tenant sees own room readings and formula, blocked from other contracts', async () => {
    const view = await getTenantContractUtilities(tenantId, contractId)
    expect(view.roomNumber).toBe('P101')
    expect(view.electricRate).toBe(3500)
    expect(view.readings[0].formula).toContain('× 3500')

    await expect(
      getTenantContractUtilities(otherTenantId, contractId),
    ).rejects.toMatchObject({ code: 'CONTRACT_NOT_FOUND' })
  })
})
