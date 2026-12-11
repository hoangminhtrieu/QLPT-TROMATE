import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app, { prisma } from '../index.js'
import { clearFailedLoginStore } from '../controllers/authController.js'

// Release audit (Final QA): black-box HTTP checks for Sprint 02 acceptance criteria (US-011..US-020)
// plus regression tests for the security defects found during the audit.
const prefix = `rel-${randomUUID().slice(0, 8)}`
const PASSWORD = 'Passw0rd!release'
let server: Server
let base: string

type Acct = Awaited<ReturnType<typeof createAccount>>
let admin: Acct
let landlord: Acct
let otherLandlord: Acct
let ctv: Acct
let seeker: Acct
let houseId = 0
let roomId = 0

async function createAccount(name: string, role: string) {
  const user = await prisma.user.create({
    data: {
      email: `${prefix}-${name}@example.test`,
      fullName: `User ${name}`,
      roles: role,
      passwordHash: await bcrypt.hash(PASSWORD, 4),
      status: 'ACTIVE',
    },
  })
  return {
    ...user,
    token: jwt.sign({ id: user.id, email: user.email, roles: role.split(','), tokenVersion: user.tokenVersion }, process.env.JWT_SECRET!),
  }
}

async function http(path: string, method = 'GET', body?: unknown, auth: { token?: string; cookie?: string } = {}) {
  const headers: Record<string, string> = {}
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`
  if (auth.cookie) headers.Cookie = auth.cookie
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${base}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let json: any = {}
  try { json = text ? JSON.parse(text) : {} } catch { json = { raw: text } }
  const setCookie = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
  const cookie = setCookie.map((c) => c.split(';')[0]).find((c) => c.startsWith('tromate_token=')) ?? ''
  return { status: res.status, body: json, cookie, serialized: text }
}

describe('Release audit — Sprint 02 acceptance criteria & security regressions', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'release-audit-secret'
    server = app.listen(0)
    await once(server, 'listening')
    const addr = server.address()
    base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`
    clearFailedLoginStore()

    admin = await createAccount('admin', 'ADMIN')
    landlord = await createAccount('landlord', 'LANDLORD')
    otherLandlord = await createAccount('other', 'LANDLORD')
    ctv = await createAccount('ctv', 'COLLABORATOR')
    seeker = await createAccount('seeker', 'SEEKER')

    houseId = (await prisma.house.create({ data: { ownerId: landlord.id, name: `Nhà ${prefix}`, address: '1 Audit St, Quận 7' } })).id
    roomId = (
      await prisma.room.create({
        data: {
          houseId, roomNumber: 'R1', monthlyRent: 3000000, area: 20, status: 'AVAILABLE',
          description: 'Phòng công khai', inventory: { amenities: [], assets: [{ name: 'Tủ lạnh nội bộ', quantity: 1 }] },
        },
      })
    ).id
  })

  afterAll(async () => {
    clearFailedLoginStore()
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } })
    const ids = users.map((u) => u.id)
    await prisma.houseCollaborator.deleteMany({ where: { houseId } })
    await prisma.post.deleteMany({ where: { authorId: { in: ids } } })
    await prisma.session.deleteMany({ where: { userId: { in: ids } } })
    await prisma.room.deleteMany({ where: { houseId } })
    await prisma.house.deleteMany({ where: { id: houseId } })
    await prisma.auditLog.deleteMany({ where: { OR: [{ userId: { in: ids } }, { resourceId: { in: ids }, resource: 'user' }] } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('US-011: sign-up cannot claim ADMIN or unknown roles; password is hashed and never returned', async () => {
    const evil = await http('/api/v1/auth/register', 'POST', { email: `${prefix}-evil@example.test`, password: PASSWORD, fullName: 'Evil User', roles: ['ADMIN'] })
    expect(evil.status).toBe(400)
    expect(await prisma.user.findUnique({ where: { email: `${prefix}-evil@example.test` } })).toBeNull()

    const bogus = await http('/api/v1/auth/register', 'POST', { email: `${prefix}-bogus@example.test`, password: PASSWORD, fullName: 'Bogus User', roles: ['SEEKER', 'SUPERUSER'] })
    expect(bogus.status).toBe(400)

    const ok = await http('/api/v1/auth/register', 'POST', { email: `${prefix}-new@example.test`, password: PASSWORD, fullName: 'New Seeker', roles: ['seeker'] })
    expect(ok.status).toBe(201)
    expect(ok.body.data.user.roles).toEqual(['SEEKER'])
    expect(ok.serialized).not.toContain(PASSWORD)
    expect(ok.serialized).not.toContain('passwordHash')
    const row = await prisma.user.findUnique({ where: { email: `${prefix}-new@example.test` } })
    expect(row?.passwordHash).toMatch(/^\$2[aby]\$/)

    const dup = await http('/api/v1/auth/register', 'POST', { email: `${prefix}-new@example.test`, password: PASSWORD, fullName: 'Dup User' })
    expect(dup.status).toBeGreaterThanOrEqual(400)
  })

  it('US-015 & US-020: only ADMIN changes roles (no self-escalation) and every change is audited and visible only to ADMIN', async () => {
    // A normal user can neither escalate themselves nor change someone else's roles — on BOTH routes
    for (const path of [`/api/v1/auth/roles/${seeker.id}`, `/api/v1/users/${seeker.id}/roles`]) {
      const self = await http(path, 'PATCH', { roles: ['LANDLORD', 'ADMIN'] }, { token: seeker.token })
      expect(self.status).toBe(403)
      const other = await http(path.replace(String(seeker.id), String(admin.id)), 'PATCH', { roles: ['TENANT'] }, { token: seeker.token })
      expect(other.status).toBe(403)
    }
    expect((await prisma.user.findUnique({ where: { id: admin.id } }))?.roles).toBe('ADMIN')
    expect((await prisma.user.findUnique({ where: { id: seeker.id } }))?.roles).toBe('SEEKER')

    const granted = await http(`/api/v1/users/${seeker.id}/roles`, 'PATCH', { roles: ['SEEKER', 'TENANT'] }, { token: admin.token })
    expect(granted.status).toBe(200)
    expect((await prisma.user.findUnique({ where: { id: seeker.id } }))?.roles).toBe('SEEKER,TENANT')

    // US-020: audit log has actor/time/action/target and is ADMIN-only
    expect((await http('/api/v1/audit-logs', 'GET', undefined, { token: seeker.token })).status).toBe(403)
    expect((await http('/api/v1/audit-logs', 'GET')).status).toBe(401)
    const logs = await http('/api/v1/audit-logs?resource=user&limit=50', 'GET', undefined, { token: admin.token })
    expect(logs.status).toBe(200)
    const entry = logs.body.data.logs.find((l: any) => l.resourceId === seeker.id && l.userId === admin.id)
    expect(entry).toBeDefined()
    expect(entry.action).toBeTruthy()
    expect(entry.createdAt).toBeTruthy()
  })

  it('US-014: only the account owner edits the profile; name length/format and avatar type are validated', async () => {
    const auth = { token: landlord.token }
    expect((await http('/api/v1/auth/profile', 'PATCH', { fullName: 'A' }, auth)).status).toBe(400)
    expect((await http('/api/v1/auth/profile', 'PATCH', { fullName: 'x'.repeat(101) }, auth)).status).toBe(400)
    expect((await http('/api/v1/auth/profile', 'PATCH', { fullName: '<b>Hack</b>' }, auth)).status).toBe(400)
    expect((await http('/api/v1/auth/profile', 'PATCH', { avatarUrl: 'javascript:alert(1)' }, auth)).status).toBe(400)
    expect((await http('/api/v1/auth/profile', 'PATCH', { avatarUrl: 'data:text/html;base64,PHNjcmlwdD4=' }, auth)).status).toBe(400)
    expect((await http('/api/v1/auth/profile', 'PATCH', { avatarUrl: 'https://cdn.example.com/avatar.exe' }, auth)).status).toBe(400)
    expect((await http('/api/v1/auth/profile', 'PATCH', { fullName: 'Chủ Trọ Hợp Lệ', avatarUrl: 'https://cdn.example.com/a/avatar.png' }, auth)).status).toBe(200)
    expect((await http('/api/v1/auth/profile', 'PATCH', { fullName: 'No Auth' })).status).toBe(401)
    const me = await prisma.user.findUnique({ where: { id: landlord.id } })
    expect(me?.fullName).toBe('Chủ Trọ Hợp Lệ')
    // Other users are untouched
    expect((await prisma.user.findUnique({ where: { id: otherLandlord.id } }))?.fullName).toBe('User other')
  })

  it('US-016: a landlord cannot read or change another landlord\'s house or rooms', async () => {
    const roomsOther = await http(`/api/v1/houses/${houseId}/rooms`, 'GET', undefined, { token: otherLandlord.token })
    expect([403, 404]).toContain(roomsOther.status)
    const edit = await http(`/api/v1/houses/${houseId}/rooms/${roomId}`, 'PUT', { monthlyRent: 1, capacity: 1, description: 'x' }, { token: otherLandlord.token })
    expect([403, 404]).toContain(edit.status)
    const own = await http(`/api/v1/houses/${houseId}/rooms`, 'GET', undefined, { token: landlord.token })
    expect(own.status).toBe(200)
    expect((await prisma.room.findUnique({ where: { id: roomId } }))?.monthlyRent).toBe(3000000)
  })

  it('US-017: a CTV sees only ACTIVE-partnership public room fields; INVITED/REVOKED links grant nothing; no contracts/invoices', async () => {
    const link = await prisma.houseCollaborator.create({ data: { userId: ctv.id, houseId, status: 'INVITED' } })
    const roomsOf = async () => (await http('/api/v1/collaborator/rooms', 'GET', undefined, { token: ctv.token })).body.data as any[]
    const housesOf = async () => (await http('/api/v1/collaborator/houses', 'GET', undefined, { token: ctv.token })).body.data as any[]

    expect(await roomsOf()).toHaveLength(0) // invited but not accepted
    expect(await housesOf()).toHaveLength(0)

    await prisma.houseCollaborator.update({ where: { id: link.id }, data: { status: 'ACTIVE' } })
    const rooms = await roomsOf()
    expect(rooms).toHaveLength(1)
    expect(rooms[0].roomNumber).toBe('R1')
    expect(rooms[0].inventory).toBeUndefined() // internal inventory never leaks to a CTV
    expect(JSON.stringify(rooms)).not.toContain('Tủ lạnh nội bộ')
    expect((await housesOf()).length).toBe(1)

    // CTV can never reach contracts / invoices / payments
    for (const path of ['/api/v1/contracts/owner', '/api/v1/invoices/owner', '/api/v1/payments/owner']) {
      expect((await http(path, 'GET', undefined, { token: ctv.token })).status).toBe(403)
    }

    await prisma.houseCollaborator.update({ where: { id: link.id }, data: { status: 'REVOKED', revokedAt: new Date() } })
    expect(await roomsOf()).toHaveLength(0) // revocation takes effect immediately
    expect(await housesOf()).toHaveLength(0)
  })

  it('XSS hardening: stored text never contains angle brackets, so it cannot open a tag in any rendering context', async () => {
    const payload = '<img src=x/onerror=alert(1)//'
    const res = await http('/api/v1/posts', 'POST', { type: 'ROOMMATE', title: `Tìm bạn ${payload}`, content: `Nội dung ${payload} đủ dài`, location: `Quận 1 ${payload}`, shareScope: `Chia đôi ${payload}` }, { token: seeker.token })
    expect(res.status).toBe(201)
    for (const field of ['title', 'content', 'location', 'shareScope']) {
      expect(res.body.data[field]).not.toMatch(/[<>]/)
    }
    const comment = await http(`/api/v1/posts/${res.body.data.id}/comments`, 'POST', { content: `Hi ${payload}` }, { token: seeker.token })
    // Comment on an unpublished post is refused for non-authors; the author may comment on their own draft
    expect([201, 400]).toContain(comment.status)
    if (comment.status === 201) expect(comment.body.data.content).not.toMatch(/[<>]/)
  })

  it('US-019: sessions are listed, individually revocable and "log out everywhere" invalidates old tokens', async () => {
    const a = await http('/api/v1/auth/login', 'POST', { email: landlord.email, password: PASSWORD })
    const b = await http('/api/v1/auth/login', 'POST', { email: landlord.email, password: PASSWORD })
    expect(a.status).toBe(200)
    expect(b.status).toBe(200)
    expect(a.cookie).toContain('tromate_token=')

    const list = await http('/api/v1/auth/sessions', 'GET', undefined, { cookie: a.cookie })
    expect(list.status).toBe(200)
    const sessions = list.body.data.sessions ?? list.body.data
    expect(Array.isArray(sessions)).toBe(true)
    expect(sessions.length).toBeGreaterThanOrEqual(2)
    expect(JSON.stringify(sessions)).not.toContain('sessionToken')
    expect(sessions[0].expiresAt).toBeTruthy() // sessions have a lifetime

    const outAll = await http('/api/v1/auth/sessions', 'DELETE', undefined, { cookie: a.cookie })
    expect(outAll.status).toBe(200)
    expect((await http('/api/v1/auth/me', 'GET', undefined, { cookie: a.cookie })).status).toBe(401)
    expect((await http('/api/v1/auth/me', 'GET', undefined, { cookie: b.cookie })).status).toBe(401)
  })

  it('US-019: revoking ONE session invalidates that session JWT immediately while the others keep working', async () => {
    const a = await http('/api/v1/auth/login', 'POST', { email: landlord.email, password: PASSWORD })
    const b = await http('/api/v1/auth/login', 'POST', { email: landlord.email, password: PASSWORD })
    expect(a.status).toBe(200)
    expect(b.status).toBe(200)
    const list = await http('/api/v1/auth/sessions', 'GET', undefined, { cookie: a.cookie })
    const sessions = list.body.data.sessions ?? list.body.data
    const other = sessions.find((s: any) => s.isCurrent === false)
    expect(other).toBeTruthy()
    const del = await http(`/api/v1/auth/sessions/${other.id}`, 'DELETE', undefined, { cookie: a.cookie })
    expect(del.status).toBe(200)
    // exactly one of the two cookies is now revoked; the current one must still work
    const [ra, rb] = [
      (await http('/api/v1/auth/me', 'GET', undefined, { cookie: a.cookie })).status,
      (await http('/api/v1/auth/me', 'GET', undefined, { cookie: b.cookie })).status,
    ]
    expect([ra, rb].sort()).toEqual([200, 401])
    expect(ra).toBe(200) // the requester's own session stays valid
    const after = await http('/api/v1/auth/sessions', 'GET', undefined, { cookie: a.cookie })
    const left = after.body.data.sessions ?? after.body.data
    expect(left.find((s: any) => s.id === other.id)).toBeUndefined()
    await http('/api/v1/auth/sessions', 'DELETE', undefined, { cookie: a.cookie })
  })

  it('US-018: failed logins lock the IP temporarily — even a correct password is refused while locked; safe error text', async () => {
    clearFailedLoginStore()
    const statuses: number[] = []
    let lastBody: any
    for (let i = 0; i < 6; i++) {
      const r = await http('/api/v1/auth/login', 'POST', { email: otherLandlord.email, password: 'wrong-password' })
      statuses.push(r.status)
      lastBody = r.body
    }
    expect(statuses.slice(0, 5).every((s) => s !== 429)).toBe(true)
    expect(statuses[5]).toBe(429) // 6th failure trips the lock
    expect(lastBody.error.code).toBe('RATE_LIMIT_EXCEEDED')

    const correct = await http('/api/v1/auth/login', 'POST', { email: otherLandlord.email, password: PASSWORD })
    expect(correct.status).toBe(429) // correct password cannot succeed while locked
    expect(correct.cookie).toBe('')
    clearFailedLoginStore()
    const after = await http('/api/v1/auth/login', 'POST', { email: otherLandlord.email, password: PASSWORD })
    expect(after.status).toBe(200)
    clearFailedLoginStore()
  })
})
