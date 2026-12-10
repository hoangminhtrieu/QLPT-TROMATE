import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const run = randomUUID()
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' })
const currentDay = new Date(localDate.format(new Date()))
const shift = (days: number) => new Date(+currentDay + days * 86_400_000)
const day = (days: number) => shift(days).toISOString().slice(0, 10)

let server: Server
let base: string
let landlord: Awaited<ReturnType<typeof account>>
let outsider: typeof landlord
let payer: typeof landlord
let roommate: typeof landlord
let guestTenant: typeof landlord
let houseId: number

async function account(name: string, role: string) {
  const user = await prisma.user.create({
    data: { email: `${run}-${name}@example.test`, fullName: name, roles: role, passwordHash: 'fixture-unused' },
  })
  return {
    ...user,
    token: jwt.sign({ id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion }, process.env.JWT_SECRET!),
  }
}

function request(path: string, method = 'GET', body?: unknown, accountToken: string | null = landlord.token) {
  return fetch(`${base}/api/v1/contracts${path}`, {
    method,
    headers: { ...(accountToken && { Authorization: `Bearer ${accountToken}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function room(name: string, status = 'AVAILABLE') {
  return prisma.room.create({ data: { houseId, roomNumber: name, status, monthlyRent: 2_000_000, area: 20 } })
}

function draft(roomId: number, overrides: Record<string, unknown> = {}) {
  return request('/owner', 'POST', {
    roomId, tenantEmail: payer.email, startDate: day(-3), endDate: day(4), monthlyRent: 2_000_000, deposit: 1_000_000, ...overrides,
  })
}

async function createDraft(roomId: number, overrides?: Record<string, unknown>) {
  const response = await draft(roomId, overrides)
  expect(response.status).toBe(201)
  const payload = await response.json() as { data: { id: number } }
  return payload.data.id
}

beforeAll(async () => {
  process.env.JWT_SECRET ??= 'isolated-contract-suite-fixture'
  ;[landlord, outsider, payer, roommate, guestTenant] = await Promise.all([
    account('owner', 'LANDLORD'), account('other-owner', 'LANDLORD'), account('payer', 'TENANT'),
    account('roommate', 'TENANT'), account('another-tenant', 'TENANT'),
  ])
  const house = await prisma.house.create({ data: { ownerId: landlord.id, name: 'QA contracts', address: 'Fixture address' } })
  houseId = house.id
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  base = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  if (landlord) {
    await prisma.invoice.deleteMany({ where: { contract: { landlordId: landlord.id } } })
    await prisma.contractDepositEntry.deleteMany({ where: { contract: { landlordId: landlord.id } } })
    await prisma.contractAlertSetting.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.contract.deleteMany({ where: { landlordId: landlord.id } })
    await prisma.house.deleteMany({ where: { ownerId: landlord.id } })
  }
  await prisma.user.deleteMany({ where: { email: { startsWith: run } } })
  await prisma.$disconnect()
})

it('creates a DRAFT only for an owned room and an active tenant with valid terms [US-041]', async () => {
  const unit = await room('P041')
  expect((await request('/owner', 'GET', undefined, null)).status).toBe(401)
  expect((await request('/owner', 'GET', undefined, payer.token)).status).toBe(403)
  expect((await draft(unit.id, { endDate: day(-4) })).status).toBe(400)
  expect((await draft(unit.id, { startDate: '2026-02-30' })).status).toBe(400)
  expect((await draft(unit.id, { deposit: -1 })).status).toBe(400)
  expect((await draft(unit.id, { monthlyRent: 0 })).status).toBe(400)
  expect((await draft(unit.id, { tenantEmail: outsider.email })).status).toBe(400)
  expect((await request('/owner', 'POST', {
    roomId: unit.id, tenantEmail: payer.email, startDate: day(0), endDate: day(5), monthlyRent: 1, deposit: 0,
  }, outsider.token)).status).toBe(404)
  const id = await createDraft(unit.id)
  expect(await prisma.contract.findUnique({ where: { id } })).toMatchObject({
    status: 'DRAFT', roomId: unit.id, tenantId: payer.id, landlordId: landlord.id,
    startDate: shift(-3), endDate: shift(4), monthlyRent: 2_000_000, deposit: 1_000_000,
  })
  expect(await prisma.room.findUnique({ where: { id: unit.id } })).toMatchObject({ status: 'AVAILABLE' })
})

it('links distinct occupants and restricts tenant reads to their own contracts [US-042, US-047]', async () => {
  const unit = await room('P042')
  const id = await createDraft(unit.id)
  const path = `/owner/${id}/occupants`
  expect((await request(path, 'POST', { email: payer.email })).status).toBe(409)
  expect((await request(path, 'POST', { email: roommate.email }, outsider.token)).status).toBe(404)
  expect((await request(path, 'POST', { email: roommate.email })).status).toBe(204)
  expect((await request(path, 'POST', { email: roommate.email })).status).toBe(409)
  expect(await prisma.contractOccupant.findMany({ where: { contractId: id } })).toEqual([{ contractId: id, tenantId: roommate.id }])
  for (const person of [payer, roommate, guestTenant]) {
    const response = await request('/mine', 'GET', undefined, person.token)
    const result = await response.json() as { data: { id: number }[] }
    const item = result.data.find((contract) => contract.id === id)
    if (person === guestTenant) expect(item).toBeUndefined()
    else {
      expect(item).toMatchObject({ id, status: 'DRAFT' })
      expect(item).not.toHaveProperty('tenantId')
      expect(item).not.toHaveProperty('occupants')
      expect(item).not.toHaveProperty('depositEntries')
    }
  }
})

it('serializes two overlapping activations and rejects unavailable dates and rooms [US-043]', async () => {
  const unit = await room('P043')
  const [first, second] = await Promise.all([createDraft(unit.id), createDraft(unit.id)])
  const results = await Promise.all([first, second].map((id) => request(`/owner/${id}/activate`, 'POST')))
  expect(results.map(({ status }) => status).sort()).toEqual([204, 409])
  expect(await (results.find(({ status }) => status === 409)!).json()).toMatchObject({ error: { code: 'OVERLAPPING_CONTRACT' } })
  expect(await prisma.contract.count({ where: { roomId: unit.id, status: 'ACTIVE' } })).toBe(1)
  expect(await prisma.room.findUnique({ where: { id: unit.id } })).toMatchObject({ status: 'OCCUPIED' })
  const future = await createDraft(unit.id, { startDate: day(6), endDate: day(8) })
  expect((await request(`/owner/${future}/activate`, 'POST')).status).toBe(409)
  const distant = await room('P043M', 'MAINTENANCE')
  const maintenance = await createDraft(distant.id)
  expect((await request(`/owner/${maintenance}/activate`, 'POST')).status).toBe(409)
  expect(await prisma.contract.findUnique({ where: { id: maintenance } })).toMatchObject({ status: 'DRAFT' })
})

it('renews with a saved previous period and prevents inclusive boundary overlaps [US-044]', async () => {
  const unit = await room('P044')
  const id = await createDraft(unit.id)
  expect((await request(`/owner/${id}/activate`, 'POST')).status).toBe(204)
  await prisma.contract.create({ data: {
    roomId: unit.id, landlordId: landlord.id, tenantId: payer.id, startDate: shift(7), endDate: shift(9),
    status: 'ACTIVE', monthlyRent: 2_000_000,
  } })
  const path = `/owner/${id}/renew`
  expect((await request(path, 'POST', { endDate: day(4) })).status).toBe(409)
  expect((await request(path, 'POST', { endDate: day(7) })).status).toBe(409)
  expect(await prisma.contractRenewal.count({ where: { contractId: id } })).toBe(0)
  expect((await request(path, 'POST', { endDate: day(6) })).status).toBe(204)
  expect(await prisma.contractRenewal.findFirst({ where: { contractId: id } })).toMatchObject({
    previousStart: shift(-3), previousEnd: shift(4), renewedUntil: shift(6),
  })
  expect(await prisma.contract.findUnique({ where: { id } })).toMatchObject({ endDate: shift(6) })
})

it('ends a contract with a handover snapshot and retains historical invoices [US-045]', async () => {
  const unit = await room('P045')
  const inventory = { amenities: ['Wi-Fi'], assets: [{ name: 'Bàn', quantity: 1 }] }
  await prisma.room.update({ where: { id: unit.id }, data: { inventory } })
  const id = await createDraft(unit.id)
  expect((await request(`/owner/${id}/activate`, 'POST')).status).toBe(204)
  const invoice = await prisma.invoice.create({ data: { contractId: id, periodStart: shift(-3), periodEnd: currentDay, totalAmount: 500_000, status: 'ISSUED' } })
  const path = `/owner/${id}/end`
  const input = { endedOn: day(0), reason: 'Trả phòng', confirmedBy: 'Chủ trọ QA' }
  expect((await request(path, 'POST', { ...input, reason: ' ' })).status).toBe(400)
  expect((await request(path, 'POST', { ...input, endedOn: day(1) })).status).toBe(409)
  expect((await request(path, 'POST', input, outsider.token)).status).toBe(404)
  expect((await request(path, 'POST', input)).status).toBe(204)
  expect(await prisma.contract.findUnique({ where: { id }, include: { handover: true } })).toMatchObject({
    status: 'ENDED', endedOn: currentDay, endReason: input.reason, endDate: shift(4),
    handover: { handoverOn: currentDay, confirmedBy: input.confirmedBy, inventory },
  })
  expect(await prisma.invoice.findUnique({ where: { id: invoice.id } })).toMatchObject({ status: 'ISSUED', totalAmount: 500_000 })
  expect(await prisma.room.findUnique({ where: { id: unit.id } })).toMatchObject({ status: 'AVAILABLE' })
})

it('records receipt and refund evidence, prevents negative and concurrent excess refunds [US-046]', async () => {
  const unit = await room('P046')
  const id = await createDraft(unit.id)
  const path = `/owner/${id}/deposits`
  const proof = { kind: 'RECEIPT', amount: 1000, voucher: 'PT001', occurredOn: day(0), confirmedBy: 'QA' }
  expect((await request(path, 'POST', { ...proof, amount: -1 })).status).toBe(400)
  expect((await request(path, 'POST', { ...proof, confirmedBy: '' })).status).toBe(400)
  expect((await request(path, 'POST', proof)).status).toBe(204)
  expect((await request(path, 'POST', proof)).status).toBe(409)
  const outcomes = await Promise.all(['PC01', 'PC02'].map((voucher) => request(path, 'POST', { ...proof, amount: 750, kind: 'REFUND', voucher })))
  expect(outcomes.map(({ status }) => status).sort()).toEqual([204, 409])
  expect(await prisma.contractDepositEntry.findMany({ where: { contractId: id }, orderBy: { id: 'asc' } })).toMatchObject([
    { voucher: proof.voucher, confirmedBy: 'QA', occurredOn: currentDay, kind: 'RECEIPT' },
    { confirmedBy: 'QA', occurredOn: currentDay, kind: 'REFUND' },
  ])
})

it('applies the configured alert threshold and dismisses each period idempotently [US-050]', async () => {
  const unit = await room('P050')
  const id = await createDraft(unit.id, { endDate: day(3) })
  expect((await request(`/owner/${id}/activate`, 'POST')).status).toBe(204)
  const threshold = (days: number) => request('/owner/alerts/settings', 'PUT', { days })
  const fetchAlerts = async () => (await (await request('/owner/alerts')).json() as { data: { days: number; alerts: { id: number; daysRemaining: number }[] } }).data
  expect((await threshold(2)).status).toBe(204)
  expect((await fetchAlerts()).alerts.find((alert) => alert.id === id)).toBeUndefined()
  expect((await threshold(3)).status).toBe(204)
  expect((await fetchAlerts()).alerts.filter((alert) => alert.id === id)).toMatchObject([{ id, daysRemaining: 3 }])
  const dismiss = `/owner/${id}/alerts/dismiss`
  expect((await request(dismiss, 'PUT', { endDate: day(3) }, outsider.token)).status).toBe(404)
  expect((await request(dismiss, 'PUT', { endDate: day(3) })).status).toBe(204)
  expect((await request(dismiss, 'PUT', { endDate: day(3) })).status).toBe(204)
  expect((await fetchAlerts()).alerts.find((alert) => alert.id === id)).toBeUndefined()
  expect(await prisma.contractAlertDismissal.count({ where: { contractId: id } })).toBe(1)
  expect((await request(`/owner/${id}/renew`, 'POST', { endDate: day(4) })).status).toBe(204)
  expect((await threshold(4)).status).toBe(204)
  expect((await fetchAlerts()).alerts.find((alert) => alert.id === id)).toMatchObject({ daysRemaining: 4 })
})
