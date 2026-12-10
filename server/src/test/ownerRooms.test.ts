import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const fixture = randomUUID()
let server: Server
let origin: string
let firstHouse: number
let secondHouse: number
let ownerId: number
let token: string
let otherToken: string
let collaboratorToken: string

async function createAccount(role: string, label: string) {
  const user = await prisma.user.create({
    data: { email: `${fixture}-${label}@example.test`, fullName: label, passwordHash: 'unused', roles: role },
  })
  return {
    id: user.id,
    token: jwt.sign({ id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion }, process.env.JWT_SECRET!),
  }
}

async function rooms(path: string, method = 'GET', body?: unknown, authorization: string | null = token) {
  return fetch(`${origin}/api/v1/houses/${path}`, {
    method,
    headers: {
      ...(authorization ? { Authorization: `Bearer ${authorization}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function createFixtureRoom(roomNumber: string, status = 'AVAILABLE') {
  return prisma.room.create({ data: { houseId: firstHouse, roomNumber, monthlyRent: 2_500_000, area: 22, status } })
}

function uploadPhoto(path: string, content: Uint8Array, type = 'image/png', authorization = token) {
  return fetch(`${origin}/api/v1/houses/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${authorization}`, 'Content-Type': type },
    body: new Uint8Array(content),
  })
}

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==', 'base64')

beforeAll(async () => {
  process.env.JWT_SECRET ??= 'isolated-room-suite-fixture'
  const owner = await createAccount('LANDLORD', 'owner')
  ownerId = owner.id
  token = owner.token
  otherToken = (await createAccount('LANDLORD', 'other')).token
  const collaborator = await createAccount('COLLABORATOR', 'collaborator')
  collaboratorToken = collaborator.token
  const houses = await Promise.all(['A', 'B'].map((letter) => prisma.house.create({
    data: { ownerId, name: `${fixture} ${letter}`, address: 'Khu trọ kiểm thử' },
  })))
  ;[firstHouse, secondHouse] = houses.map((house) => house.id)
  await prisma.houseCollaborator.create({ data: { houseId: firstHouse, userId: collaborator.id } })
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  origin = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  if (ownerId) {
    await prisma.contract.deleteMany({ where: { room: { house: { ownerId } } } })
    await prisma.house.deleteMany({ where: { ownerId } })
  }
  await prisma.user.deleteMany({ where: { email: { startsWith: fixture } } })
  await prisma.$disconnect()
})

describe('Owner room API on MySQL', () => {
  it('persists nonnegative values with zero allowed and prevents concurrent duplicate room numbers per house [US-031]', async () => {
    const room = { roomNumber: '  QA21  ', monthlyRent: 0, area: 0 }
    const results = await Promise.all([rooms(`${firstHouse}/rooms`, 'POST', room), rooms(`${firstHouse}/rooms`, 'POST', room)])
    expect(results.map((result) => result.status).sort()).toEqual([201, 409])
    const duplicate = results.find((result) => result.status === 409)!
    expect(await duplicate.json()).toMatchObject({ error: { code: 'ROOM_NUMBER_EXISTS' } })
    expect((await rooms(`${secondHouse}/rooms`, 'POST', room)).status).toBe(201)
    const response = await rooms(`${firstHouse}/rooms`)
    expect(await response.json()).toMatchObject({ data: { id: firstHouse, rooms: [{ roomNumber: 'QA21', area: 0, monthlyRent: 0 }] } })
  })

  it('validates numbers and authorization before creating rooms [US-031]', async () => {
    const draft = { roomNumber: 'QA22', area: 15, monthlyRent: 4_000_000 }
    expect((await rooms(`${firstHouse}/rooms`, 'POST', { ...draft, area: -1 })).status).toBe(400)
    expect((await rooms(`${firstHouse}/rooms`, 'POST', { ...draft, monthlyRent: -1 })).status).toBe(400)
    expect((await rooms(`${firstHouse}/rooms`, 'POST', draft, null)).status).toBe(401)
    expect((await rooms(`${firstHouse}/rooms`, 'POST', draft, collaboratorToken)).status).toBe(403)
    expect((await rooms(`${firstHouse}/rooms`, 'POST', draft, otherToken)).status).toBe(404)
  })

  it('updates room details without updating historical contract rent [US-032]', async () => {
    const room = await createFixtureRoom('QA32')
    const contract = await prisma.contract.create({ data: {
      roomId: room.id, landlordId: ownerId, startDate: new Date('2025-01-01'), monthlyRent: 2_000_000,
    } })
    const path = `${firstHouse}/rooms/${room.id}`
    const details = { description: 'Gần cầu thang', monthlyRent: 2_800_000, capacity: 3 }
    expect((await rooms(path, 'PUT', details, otherToken)).status).toBe(404)
    expect((await rooms(`${secondHouse}/rooms/${room.id}`, 'PUT', details)).status).toBe(404)
    expect((await rooms(path, 'PUT', { ...details, capacity: 1.5 })).status).toBe(400)
    expect((await rooms(path, 'PUT', details)).status).toBe(204)
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toMatchObject(details)
    expect(await prisma.contract.findUnique({ where: { id: contract.id } })).toMatchObject({ monthlyRent: 2_000_000 })
  })

  it('lists each status for the owner and excludes deleted rooms [US-035]', async () => {
    const group = await Promise.all([
      createFixtureRoom('QA35a'), createFixtureRoom('QA35b', 'OCCUPIED'),
      createFixtureRoom('QA35c', 'MAINTENANCE'), createFixtureRoom('QA35d', 'DELETED'),
    ])
    const result = await rooms(`${firstHouse}/rooms`)
    const body = await result.json() as { data: { rooms: { id: number; status: string }[] } }
    expect(body.data.rooms.filter((room) => group.some((match) => match.id === room.id))
      .map((room) => room.status).sort()).toEqual(['AVAILABLE', 'MAINTENANCE', 'OCCUPIED'])
    expect((await rooms(`${firstHouse}/rooms`, 'GET', undefined, otherToken)).status).toBe(404)
  })

  it('blocks maintenance during an effective lease and saves valid transitions [US-036]', async () => {
    const room = await createFixtureRoom('QA36')
    const path = `${firstHouse}/rooms/${room.id}/maintenance`
    const lease = await prisma.contract.create({ data: {
      roomId: room.id, landlordId: ownerId, startDate: new Date('2025-01-01'), monthlyRent: 2_500_000, status: 'ACTIVE',
    } })
    const blocked = await rooms(path, 'PATCH', { maintenance: true })
    expect(blocked.status).toBe(409)
    expect(await blocked.json()).toMatchObject({ error: { code: 'ACTIVE_CONTRACT' } })
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toMatchObject({ status: 'AVAILABLE' })
    await prisma.contract.update({ where: { id: lease.id }, data: { status: 'ENDED' } })
    expect((await rooms(path, 'PATCH', { maintenance: true })).status).toBe(204)
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toMatchObject({ status: 'MAINTENANCE' })
    expect((await rooms(path, 'PATCH', { maintenance: false })).status).toBe(204)
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toMatchObject({ status: 'AVAILABLE' })
  })

  it('returns contract history in time order and only for the owner [US-038]', async () => {
    const room = await createFixtureRoom('QA38')
    const old = await prisma.contract.create({ data: {
      roomId: room.id, landlordId: ownerId, startDate: new Date('2024-01-01'), monthlyRent: 1_500_000,
    } })
    const recent = await prisma.contract.create({ data: {
      roomId: room.id, landlordId: ownerId, startDate: new Date('2025-01-01'), monthlyRent: 2_500_000,
    } })
    const path = `${firstHouse}/rooms/${room.id}/history`
    expect((await rooms(path, 'GET', undefined, otherToken)).status).toBe(404)
    expect((await rooms(path, 'GET', undefined, collaboratorToken)).status).toBe(403)
    expect((await rooms(`${secondHouse}/rooms/${room.id}/history`)).status).toBe(404)
    expect(await (await rooms(path)).json()).toMatchObject({ data: [{ id: recent.id }, { id: old.id }] })
  })

  it('validates, stores, orders and removes photos and denies other owners [US-033]', async () => {
    const room = await createFixtureRoom('QA33')
    const photos = `${firstHouse}/rooms/${room.id}/photos`
    expect((await uploadPhoto(photos, png, 'image/png', otherToken)).status).toBe(404)
    expect((await uploadPhoto(photos, png, 'image/jpeg')).status).toBe(415)
    expect((await uploadPhoto(photos, Buffer.from('not an image'))).status).toBe(415)
    expect((await uploadPhoto(photos, Buffer.alloc(2 * 1024 * 1024 + 1))).status).toBe(413)
    const original = await uploadPhoto(photos, png)
    const second = await uploadPhoto(photos, png)
    expect([original.status, second.status]).toEqual([201, 201])
    const { data: firstPhoto } = await original.json() as { data: { id: number } }
    const { data: secondPhoto } = await second.json() as { data: { id: number } }
    const path = `${photos}/${firstPhoto.id}`
    const served = await rooms(path)
    expect(served.headers.get('content-type')).toBe('image/png')
    expect(Buffer.from(await served.arrayBuffer())).toEqual(png)
    expect((await rooms(path, 'GET', undefined, otherToken)).status).toBe(404)
    expect((await rooms(path, 'DELETE', undefined, otherToken)).status).toBe(404)
    expect((await rooms(`${photos}/order`, 'PUT', { ids: [secondPhoto.id] })).status).toBe(409)
    expect((await rooms(`${photos}/order`, 'PUT', { ids: [secondPhoto.id, firstPhoto.id] })).status).toBe(204)
    expect(await (await rooms(photos)).json()).toMatchObject({ data: [{ id: secondPhoto.id }, { id: firstPhoto.id }] })
    expect((await rooms(path, 'DELETE')).status).toBe(204)
    expect((await rooms(path)).status).toBe(404)
    expect(await (await rooms(photos)).json()).toMatchObject({ data: [{ id: secondPhoto.id }] })
  })

  it('keeps a dated inventory snapshot when the owner edits assets later [US-034, US-039]', async () => {
    const room = await createFixtureRoom('QA39')
    const path = `${firstHouse}/rooms/${room.id}`
    const old = { amenities: ['Wi-Fi'], assets: [{ name: 'Bàn', quantity: 2 }] }
    const updated = { amenities: [], assets: [{ name: 'Ghế', quantity: 1 }] }
    const handover = { handoverOn: '2026-12-10', confirmedBy: 'Chủ trọ QA' }
    expect((await rooms(`${path}/inventory`, 'PUT', old, otherToken)).status).toBe(404)
    expect((await rooms(`${path}/handovers`, 'POST', handover, otherToken)).status).toBe(404)
    expect((await rooms(`${path}/inventory`, 'PUT', { amenities: [], assets: [{ name: 'Ghế', quantity: 0 }] })).status).toBe(400)
    expect((await rooms(`${path}/inventory`, 'PUT', old)).status).toBe(204)
    expect((await rooms(`${path}/handovers`, 'POST', { ...handover, handoverOn: '2026-02-30' })).status).toBe(400)
    expect((await rooms(`${path}/handovers`, 'POST', { ...handover, confirmedBy: ' ' })).status).toBe(400)
    expect((await rooms(`${path}/handovers`, 'POST', handover)).status).toBe(201)
    expect((await rooms(`${path}/inventory`, 'PUT', updated)).status).toBe(204)
    expect(await (await rooms(`${path}/inventory`)).json()).toMatchObject({
      data: { inventory: updated, handovers: [{ confirmedBy: handover.confirmedBy, handoverOn: '2026-12-10T00:00:00.000Z', inventory: old }] },
    })
  })

  it('persists the visibility flag, retains owner data and filters both assigned feeds [US-037]', async () => {
    const room = await createFixtureRoom('QA37')
    const path = `${firstHouse}/rooms/${room.id}/visibility`
    const ownerRooms = `${firstHouse}/rooms`
    const assigned = async () => {
      const headers = { Authorization: `Bearer ${collaboratorToken}` }
      const responses = await Promise.all(['rooms', 'houses'].map((resource) =>
        fetch(`${origin}/api/v1/collaborator/${resource}`, { headers })))
      expect(responses.map((response) => response.status)).toEqual([200, 200])
      const [flat, byHouse] = await Promise.all(responses.map((response) => response.json())) as [
        { data: { id: number }[] }, { data: { houseId: number; rooms: { id: number }[] }[] },
      ]
      return [flat.data.map(({ id }) => id), byHouse.data.find(({ houseId }) => houseId === firstHouse)?.rooms.map(({ id }) => id)]
    }
    expect(await assigned()).toEqual([expect.arrayContaining([room.id]), expect.arrayContaining([room.id])])
    for (const [auth, status] of [[null, 401], [collaboratorToken, 403], [otherToken, 404]] as const) {
      expect((await rooms(path, 'PATCH', { isHidden: true }, auth)).status).toBe(status)
    }
    expect((await rooms(`${secondHouse}/rooms/${room.id}/visibility`, 'PATCH', { isHidden: true })).status).toBe(404)
    expect((await rooms(path, 'PATCH', { isHidden: 'true' })).status).toBe(400)
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toMatchObject({ isHidden: false })
    expect((await rooms(path, 'PATCH', { isHidden: true })).status).toBe(204)
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toMatchObject({
      isHidden: true, roomNumber: room.roomNumber, monthlyRent: room.monthlyRent, area: room.area, status: room.status,
    })
    expect(await (await rooms(ownerRooms)).json()).toMatchObject({
      data: { rooms: expect.arrayContaining([expect.objectContaining({ id: room.id, isHidden: true })]) },
    })
    for (const ids of await assigned()) {
      expect(ids).toBeDefined()
      expect(ids).not.toContain(room.id)
    }
    const anonymous = await Promise.all([
      rooms(ownerRooms, 'GET', undefined, null),
      ...['rooms', 'houses'].map((resource) => fetch(`${origin}/api/v1/collaborator/${resource}`)),
    ])
    expect(anonymous.map((response) => response.status)).toEqual([401, 401, 401])
    expect((await rooms(path, 'PATCH', { isHidden: false })).status).toBe(204)
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toMatchObject({ isHidden: false })
    expect(await assigned()).toEqual([expect.arrayContaining([room.id]), expect.arrayContaining([room.id])])
  })

  it('reports missing price, area and actual photos on each fresh owner request [US-040]', async () => {
    const room = await prisma.room.create({ data: { houseId: firstHouse, roomNumber: 'QA40', monthlyRent: 0 } })
    const path = `${firstHouse}/rooms/${room.id}`
    const ownerRooms = `${firstHouse}/rooms`
    const expectMissing = async (...fields: string[]) => {
      expect(await (await rooms(ownerRooms)).json()).toMatchObject({
        data: { rooms: expect.arrayContaining([expect.objectContaining({ id: room.id, missingListingFields: fields })]) },
      })
    }
    await expectMissing('monthlyRent', 'area', 'photos')
    await prisma.room.update({ where: { id: room.id }, data: { area: 0 } })
    await expectMissing('monthlyRent', 'area', 'photos')
    expect((await rooms(path, 'PUT', { monthlyRent: -1, capacity: null, description: null })).status).toBe(400)
    expect((await rooms(path, 'PUT', { monthlyRent: 2_000_000, capacity: null, description: null })).status).toBe(204)
    await expectMissing('area', 'photos')
    await prisma.room.update({ where: { id: room.id }, data: { area: 18 } })
    await expectMissing('photos')
    const photo = await uploadPhoto(`${path}/photos`, png)
    expect(photo.status).toBe(201)
    await expectMissing()
    const { data: { id: photoId } } = await photo.json() as { data: { id: number } }
    expect((await rooms(`${path}/photos/${photoId}`, 'DELETE')).status).toBe(204)
    await expectMissing('photos')
    expect((await rooms(ownerRooms, 'GET', undefined, otherToken)).status).toBe(404)
  })
})
