import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'

const prefix = `sp10-${randomUUID().slice(0, 8)}`
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let landlord: Acct
let otherLandlord: Acct
let ctv: Acct
let tenant: Acct

let houseId = 0
let roomId = 0
let incompleteRoomId = 0
let hiddenRoomId = 0

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `User ${name}`,
      roles: role,
      passwordHash: 'fixture-unused',
      status: 'ACTIVE',
    },
  })
  return {
    ...user,
    token: jwt.sign(
      { id: user.id, email: user.email, roles: [role], tokenVersion: user.tokenVersion },
      process.env.JWT_SECRET!
    ),
  }
}

async function api(path: string, method = 'GET', body?: unknown, token: string | null = null) {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const json = (await res.json().catch(() => ({}))) as any
  return { status: res.status, body: json }
}

describe('Sprint 10 — 1-Click Sync, Auto-RENTED, needs_update & CTV Partnerships (US-091..US-100, US-037, US-040)', () => {
  beforeAll(async () => {
    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address()
    const port = typeof addr === 'object' && addr ? addr.port : 0
    base = `http://127.0.0.1:${port}`

    landlord = await createAccount('landlord', 'LANDLORD')
    otherLandlord = await createAccount('other', 'LANDLORD')
    ctv = await createAccount('ctv', 'CTV')
    tenant = await createAccount('tenant', 'TENANT')

    const house = await prisma.house.create({
      data: {
        ownerId: landlord.id,
        name: `Nhà trọ ${prefix}`,
        address: '456 Lê Văn Lương, Quận 7, TP.HCM',
        status: 'ACTIVE',
      },
    })
    houseId = house.id

    const r1 = await prisma.room.create({
      data: {
        houseId,
        roomNumber: 'S101',
        monthlyRent: 4800000,
        area: 28,
        capacity: 2,
        status: 'AVAILABLE',
        isHidden: false,
        description: 'Phòng mới xây, có gác và ban công.',
        inventory: { amenities: ['Máy lạnh', 'Wi-Fi'], assets: [] },
      },
    })
    roomId = r1.id
    // Attach a real photo row so US-040 completeness passes
    await prisma.roomPhoto.create({
      data: {
        roomId,
        contentType: 'image/png',
        content: Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'),
        position: 1,
      },
    })

    // Room missing photos (US-040)
    incompleteRoomId = (
      await prisma.room.create({
        data: {
          houseId,
          roomNumber: 'S102',
          monthlyRent: 3500000,
          area: 20,
          status: 'AVAILABLE',
          isHidden: false,
        },
      })
    ).id

    // Hidden room (US-037)
    hiddenRoomId = (
      await prisma.room.create({
        data: {
          houseId,
          roomNumber: 'S103',
          monthlyRent: 4000000,
          area: 25,
          status: 'AVAILABLE',
          isHidden: true,
        },
      })
    ).id
  })

  afterAll(async () => {
    const userIds = [landlord.id, otherLandlord.id, ctv.id, tenant.id]
    await prisma.referralLead.deleteMany({ where: { houseId } })
    await prisma.post.deleteMany({ where: { authorId: { in: userIds } } })
    await prisma.contract.deleteMany({ where: { roomId: { in: [roomId, incompleteRoomId, hiddenRoomId] } } })
    await prisma.roomHandover.deleteMany({ where: { roomId: { in: [roomId, incompleteRoomId, hiddenRoomId] } } })
    await prisma.houseCollaborator.deleteMany({ where: { houseId } })
    await prisma.roomPhoto.deleteMany({ where: { roomId: { in: [roomId, incompleteRoomId, hiddenRoomId] } } })
    await prisma.room.deleteMany({ where: { houseId } })
    await prisma.house.deleteMany({ where: { id: houseId } })
    await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('US-091, US-092, US-093, US-037 & US-040: preview, 1-click publish, completeness block, hidden room block & concurrent duplicate guard', async () => {
    // US-091: Preview returns public fields only (zero CCCD/contracts)
    const prev = await api(`/api/v1/sync/rooms/${roomId}/preview`, 'GET', undefined, landlord.token)
    expect(prev.status).toBe(200)
    expect(prev.body.data.canPublish).toBe(true)
    expect(prev.body.data.price).toBe(4800000)
    expect(prev.body.data.area).toBe(28)
    expect(prev.body.data.cccd).toBeUndefined()
    expect(prev.body.data.contracts).toBeUndefined()

    // Non-owner cannot preview or publish
    const unauthPrev = await api(`/api/v1/sync/rooms/${roomId}/preview`, 'GET', undefined, otherLandlord.token)
    expect(unauthPrev.status).toBe(403)

    // US-040: Incomplete room (missing photos) cannot be 1-click published
    const incPub = await api(`/api/v1/sync/rooms/${incompleteRoomId}/publish`, 'POST', {}, landlord.token)
    expect(incPub.status).toBe(400)
    expect(incPub.body.error.code).toBe('ROOM_INCOMPLETE_FOR_SYNC')

    // US-037: Hidden room cannot be 1-click published and does not appear in public feed
    const hidPub = await api(`/api/v1/sync/rooms/${hiddenRoomId}/publish`, 'POST', {}, landlord.token)
    expect(hidPub.status).toBe(400)
    expect(hidPub.body.error.code).toBe('ROOM_HIDDEN')

    // US-092 & US-093: Two concurrent 1-click publish requests -> exactly ONE 201 and ONE 409 DUPLICATE_ACTIVE_LISTING
    const [rA, rB] = await Promise.all([
      api(`/api/v1/sync/rooms/${roomId}/publish`, 'POST', { title: `Tin đồng bộ 1 chạm ${prefix}` }, landlord.token),
      api(`/api/v1/sync/rooms/${roomId}/publish`, 'POST', { title: `Tin đồng bộ 1 chạm ${prefix}` }, landlord.token),
    ])
    const statuses = [rA.status, rB.status].sort()
    expect(statuses).toEqual([201, 409])
    const createdPost = rA.status === 201 ? rA.body.data.post : rB.body.data.post
    expect(createdPost.roomId).toBe(roomId)
    expect(createdPost.status).toBe('PUBLISHED')

    // ListingRoomLink created
    const link = await prisma.listingRoomLink.findUnique({
      where: { roomId_postId: { roomId, postId: createdPost.id } },
    })
    expect(link).not.toBeNull()

    // US-093: Explicit updateExisting updates in-place instead of creating a duplicate
    const upd = await api(
      `/api/v1/sync/rooms/${roomId}/publish`,
      'POST',
      { updateExisting: true, title: `Tin đã cập nhật tại chỗ ${prefix}` },
      landlord.token
    )
    expect(upd.status).toBe(200)
    expect(upd.body.data.action).toBe('UPDATED')
    expect(upd.body.data.post.id).toBe(createdPost.id)
  })

  it('US-095, US-094 & US-096: price edit flags needs_update without overwriting, ACTIVE contract auto-marks RENTED, reopen requires preview confirm + audit', async () => {
    const activePost = await prisma.post.findFirst({ where: { roomId, status: 'PUBLISHED' } })
    expect(activePost).not.toBeNull()
    const originalTitle = activePost!.title
    const originalPrice = Number(activePost!.price)

    // US-095: Edit room price -> flags needsUpdate=true WITHOUT overwriting post title or price
    const editRoomRes = await api(
      `/api/v1/houses/${houseId}/rooms/${roomId}`,
      'PUT',
      { monthlyRent: 5200000, capacity: 2, description: 'Đã cập nhật giá mới' },
      landlord.token
    )
    expect(editRoomRes.status).toBe(204)

    const flagged = await prisma.post.findUnique({ where: { id: activePost!.id } })
    expect(flagged?.needsUpdate).toBe(true)
    expect(flagged?.title).toBe(originalTitle)
    expect(Number(flagged?.price)).toBe(originalPrice) // NOT silently overwritten!

    // US-094: Activate a contract on roomId -> room becomes OCCUPIED and post auto-transitions to RENTED
    const today = new Date().toISOString().slice(0, 10)
    const nextMonth = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10)
    const draft = await api(
      '/api/v1/contracts/owner',
      'POST',
      { roomId, tenantEmail: tenant.email, startDate: today, endDate: nextMonth, monthlyRent: 5200000, deposit: 5200000 },
      landlord.token
    )
    expect(draft.status).toBe(201)
    const contractId = draft.body.data.id

    const act = await api(`/api/v1/contracts/owner/${contractId}/activate`, 'POST', {}, landlord.token)
    expect(act.status).toBe(204)

    const rentedPost = await prisma.post.findUnique({ where: { id: activePost!.id } })
    expect(rentedPost?.status).toBe('RENTED')

    // RENTED post must NOT appear in public feed
    const publicFeed = await api(`/api/v1/posts?q=${encodeURIComponent(prefix)}`)
    expect(publicFeed.body.data.items.some((p: any) => p.id === activePost!.id)).toBe(false)

    // US-096: Reopen fails while room is OCCUPIED
    const reopenFail = await api(
      `/api/v1/sync/posts/${activePost!.id}/reopen`,
      'POST',
      { confirmPreview: true },
      landlord.token
    )
    expect(reopenFail.status).toBe(400)

    // End contract -> room returns AVAILABLE -> reopen without confirmPreview fails (400), with confirmPreview succeeds (200) + AuditLog
    const ended = await api(
      `/api/v1/contracts/owner/${contractId}/end`,
      'POST',
      { endedOn: today, reason: 'Trả phòng sớm', confirmedBy: 'Chủ trọ' },
      landlord.token
    )
    expect(ended.status).toBe(204)

    const noConfirm = await api(`/api/v1/sync/posts/${activePost!.id}/reopen`, 'POST', {}, landlord.token)
    expect(noConfirm.status).toBe(400)

    const reopened = await api(
      `/api/v1/sync/posts/${activePost!.id}/reopen`,
      'POST',
      { confirmPreview: true, refreshFromRoom: true },
      landlord.token
    )
    expect(reopened.status).toBe(200)
    expect(reopened.body.data.status).toBe('PUBLISHED')
    expect(Number(reopened.body.data.price)).toBe(5200000)

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'POST_REOPENED', resourceId: activePost!.id },
    })
    expect(audit).not.toBeNull()
  })

  it('US-097, US-098, US-099 & US-100: CTV invite/accept/revoke, public-only room pool, referral post & lead tracking without auto-PAID commission', async () => {
    // Before invite, CTV pool is empty
    const pool0 = await api('/api/v1/partnerships/pool', 'GET', undefined, ctv.token)
    expect(pool0.status).toBe(200)
    expect(pool0.body.data.items).toHaveLength(0)

    // US-097: Landlord invites CTV -> status INVITED (CTV pool STILL empty until accepted)
    const inv = await api('/api/v1/partnerships/invite', 'POST', { houseId, email: ctv.email }, landlord.token)
    expect(inv.status).toBe(201)
    expect(inv.body.data.status).toBe('INVITED')
    const partnershipId = inv.body.data.id

    const poolInvited = await api('/api/v1/partnerships/pool', 'GET', undefined, ctv.token)
    expect(poolInvited.body.data.items).toHaveLength(0)

    // CTV accepts -> ACTIVE
    const acc = await api(`/api/v1/partnerships/${partnershipId}/accept`, 'POST', {}, ctv.token)
    expect(acc.status).toBe(200)
    expect(acc.body.data.status).toBe('ACTIVE')

    // US-098: CTV sees ONLY AVAILABLE & non-hidden rooms (S101 & S102, NOT hidden S103), public fields only
    const poolActive = await api('/api/v1/partnerships/pool', 'GET', undefined, ctv.token)
    expect(poolActive.status).toBe(200)
    const poolRoomIds = poolActive.body.data.items.map((r: any) => r.roomId)
    expect(poolRoomIds).toContain(roomId)
    expect(poolRoomIds).not.toContain(hiddenRoomId)
    expect(poolActive.body.data.items[0].contracts).toBeUndefined()

    // US-099: CTV publishes referral post -> unique referralCode, still CANNOT edit room
    const ctvPost = await api(
      `/api/v1/partnerships/rooms/${roomId}/post`,
      'POST',
      { title: `CTV giới thiệu phòng S101 ${prefix}` },
      ctv.token
    )
    expect(ctvPost.status).toBe(201)
    const refCode = ctvPost.body.data.referralCode
    expect(refCode).toMatch(/^REF-/)

    const ctvEditRoom = await api(
      `/api/v1/houses/${houseId}/rooms/${roomId}`,
      'PUT',
      { monthlyRent: 1000000, capacity: 2, description: 'CTV sửa trái phép' },
      ctv.token
    )
    expect(ctvEditRoom.status).toBe(403)

    // US-099 & US-100: Seeker submits lead with referralCode -> recorded with timestamp & commissionStatus === UNPAID
    const leadRes = await api('/api/v1/partnerships/leads', 'POST', {
      referralCode: refCode,
      seekerName: 'Nguyễn Minh Khách',
      seekerContact: '0909123456',
      note: 'Muốn xem phòng chiều nay',
    })
    expect(leadRes.status).toBe(201)
    expect(leadRes.body.data.status).toBe('NEW')
    expect(leadRes.body.data.commissionStatus).toBe('UNPAID')
    const leadId = leadRes.body.data.id

    // Landlord sees referral history & marks lead CONVERTED -> commission STILL NOT auto-PAID
    const hist = await api('/api/v1/partnerships/referrals', 'GET', undefined, landlord.token)
    expect(hist.status).toBe(200)
    expect(hist.body.data.items.some((l: any) => l.id === leadId && l.referralCode === refCode)).toBe(true)

    const conv = await api(
      `/api/v1/partnerships/referrals/${leadId}`,
      'PATCH',
      { status: 'CONVERTED', commissionAmount: 500000 },
      landlord.token
    )
    expect(conv.status).toBe(200)
    expect(conv.body.data.status).toBe('CONVERTED')
    expect(conv.body.data.commissionStatus).toBe('UNPAID')

    // US-097: Landlord revokes partnership -> CTV pool immediately returns 0 rooms
    const rev = await api(`/api/v1/partnerships/${partnershipId}/revoke`, 'POST', {}, landlord.token)
    expect(rev.status).toBe(200)
    expect(rev.body.data.status).toBe('REVOKED')

    const poolAfterRevoke = await api('/api/v1/partnerships/pool', 'GET', undefined, ctv.token)
    expect(poolAfterRevoke.body.data.items).toHaveLength(0)
  })

  it('US-040: completing missing area + uploading verified room photo syncs actual RoomPhoto URLs and enforces public visibility rules', async () => {
    // Start with area = 0 and 0 photos on incompleteRoomId -> missing ['area', 'photos']
    await prisma.room.update({ where: { id: incompleteRoomId }, data: { area: 0 } })
    const listBefore = await api(`/api/v1/houses/${houseId}/rooms`, 'GET', undefined, landlord.token)
    const rBefore = listBefore.body.data.rooms.find((r: any) => r.id === incompleteRoomId)
    expect(rBefore.missingListingFields).toEqual(['area', 'photos'])

    // Landlord edits room area via PUT /rooms/:roomId
    const editArea = await api(
      `/api/v1/houses/${houseId}/rooms/${incompleteRoomId}`,
      'PUT',
      { monthlyRent: 3500000, area: 24.5, capacity: 2, description: 'Đã cập nhật đủ diện tích' },
      landlord.token
    )
    expect(editArea.status).toBe(204)

    // Upload a valid 1x1 PNG via POST /photos
    const validPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==',
      'base64'
    )
    const uploadRes = await fetch(`${base}/api/v1/houses/${houseId}/rooms/${incompleteRoomId}/photos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${landlord.token}`, 'Content-Type': 'image/png' },
      body: new Uint8Array(validPng),
    })
    expect(uploadRes.status).toBe(201)
    const uploadedPhotoId = ((await uploadRes.json()) as { data: { id: number } }).data.id
    const syncedUrl = `/api/v1/posts/room-photos/${uploadedPhotoId}`

    // Before publish: owner can preview syncedUrl (200), anonymous visitor gets 404
    const anonBefore = await fetch(`${base}${syncedUrl}`)
    expect(anonBefore.status).toBe(404)
    const ownerPreviewImg = await fetch(`${base}${syncedUrl}`, {
      headers: { Authorization: `Bearer ${landlord.token}` },
    })
    expect(ownerPreviewImg.status).toBe(200)
    expect(ownerPreviewImg.headers.get('content-type')).toContain('image/png')

    // Preview endpoint exposes photoUrls and 0 missingFields
    const prev = await api(`/api/v1/sync/rooms/${incompleteRoomId}/preview`, 'GET', undefined, landlord.token)
    expect(prev.status).toBe(200)
    expect(prev.body.data.canPublish).toBe(true)
    expect(prev.body.data.missingFields).toEqual([])
    expect(prev.body.data.photoUrls).toEqual([syncedUrl])

    // 1-Click Publish attaches the real synced RoomPhoto URL onto PostPhoto
    const pub = await api(`/api/v1/sync/rooms/${incompleteRoomId}/publish`, 'POST', {}, landlord.token)
    expect(pub.status).toBe(201)
    const postDetail = await api(`/api/v1/posts/${pub.body.data.post.id}`)
    expect(postDetail.status).toBe(200)
    expect(postDetail.body.data.photos.map((p: any) => p.url)).toEqual([syncedUrl])

    // After publish: anonymous visitor can load the room photo (200)
    const anonAfter = await fetch(`${base}${syncedUrl}`)
    expect(anonAfter.status).toBe(200)

    // If landlord hides the room (US-037), anonymous access to that room photo is blocked (404)
    const hideRoom = await api(
      `/api/v1/houses/${houseId}/rooms/${incompleteRoomId}/visibility`,
      'PATCH',
      { isHidden: true },
      landlord.token
    )
    expect(hideRoom.status).toBe(204)
    const anonHidden = await fetch(`${base}${syncedUrl}`)
    expect(anonHidden.status).toBe(404)
  })
})
