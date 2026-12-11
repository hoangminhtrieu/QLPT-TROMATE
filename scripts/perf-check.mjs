/**
 * TrọMate performance check (Final QA, Task 4).
 *
 * SAFETY: runs ONLY against the isolated TEST database (port 3307 / name contains "test").
 * It seeds synthetic data (all emails start with "perf-"), measures real HTTP latency against a backend
 * that the caller already started on PERF_BASE_URL, prints EXPLAIN plans for the hot queries and then deletes
 * everything it created. It never touches the development database.
 *
 *   cd server
 *   npx dotenv -e .env.test -- node ../scripts/perf-check.mjs
 */
import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'

const require = createRequire(new URL('../server/package.json', import.meta.url))
const jwt = require('jsonwebtoken')
const { PrismaClient } = require('@prisma/client')

const dbUrl = process.env.DATABASE_URL || ''
if (!/:3307\//.test(dbUrl) || !/test/i.test(dbUrl)) {
  console.error('REFUSING TO RUN: DATABASE_URL must point at the isolated test DB (port 3307, name containing "test").')
  process.exit(2)
}
const BASE = process.env.PERF_BASE_URL || 'http://127.0.0.1:3002'
const SECRET = process.env.JWT_SECRET
if (!SECRET) { console.error('JWT_SECRET missing'); process.exit(2) }

const N_POSTS = Number(process.env.PERF_POSTS || 5000)
const N_CONTRACTS = Number(process.env.PERF_CONTRACTS || 300)
const MONTHS = 10
const N_SEEKERS = 300
const N_CONV = 400
const MSGS_PER_CONV = 20
const REQUESTS = Number(process.env.PERF_REQUESTS || 300)
const CONCURRENCY = Number(process.env.PERF_CONCURRENCY || 20)

const prisma = new PrismaClient()
const rnd = (a, b) => a + Math.random() * (b - a)
const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n))

async function cleanup() {
  // Isolated test DB only (guarded above). Plain sub-selects, single connection, FK checks off.
  const PU = "(SELECT id FROM user WHERE email LIKE 'perf-%')"
  const PH = `(SELECT id FROM house WHERE owner_id IN ${PU})`
  const PR = `(SELECT id FROM room WHERE house_id IN ${PH})`
  const PC = `(SELECT id FROM contract WHERE landlord_id IN ${PU})`
  const PI = `(SELECT id FROM invoices WHERE contract_id IN ${PC})`
  const PP = `(SELECT id FROM post WHERE author_id IN ${PU})`
  const PV = `(SELECT id FROM conversation WHERE post_id IN ${PP})`
  const stmts = [
    `DELETE FROM message WHERE conversation_id IN ${PV}`,
    `DELETE FROM conversation WHERE post_id IN ${PP}`,
    `DELETE FROM payments WHERE invoice_id IN ${PI}`,
    `DELETE FROM invoice_items WHERE invoice_id IN ${PI}`,
    `DELETE FROM invoices WHERE contract_id IN ${PC}`,
    `DELETE FROM post_report WHERE post_id IN ${PP}`,
    `DELETE FROM post_photo WHERE post_id IN ${PP}`,
    `DELETE FROM post WHERE author_id IN ${PU}`,
    `DELETE FROM contract WHERE landlord_id IN ${PU}`,
    `DELETE FROM room WHERE house_id IN ${PH}`,
    `DELETE FROM house WHERE owner_id IN ${PU}`,
    `DELETE FROM audit_logs WHERE user_id IN ${PU}`,
    `DELETE FROM user WHERE email LIKE 'perf-%'`,
  ]
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS=0')
    for (const s of stmts) {
      try { await tx.$executeRawUnsafe(s) } catch (e) { console.error('CLEANUP FAIL:', s.slice(0, 60), e.meta?.message || e.message); throw e }
    }
    await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS=1')
  }, { timeout: 120000 })
}
async function seed() {
  const t0 = performance.now()
  const hash = 'perf-fixture-not-a-real-hash'
  const mk = (n, roles) => ({ email: `perf-${n}@example.test`, fullName: `Perf ${n}`, roles, passwordHash: hash, status: 'ACTIVE' })
  await prisma.user.createMany({ data: [mk('admin', 'ADMIN'), mk('landlord', 'LANDLORD'), mk('tenant', 'TENANT')] })
  await prisma.user.createMany({ data: Array.from({ length: N_SEEKERS }, (_, i) => mk(`seeker${i}`, 'SEEKER')) })
  const users = await prisma.user.findMany({ where: { email: { startsWith: 'perf-' } }, select: { id: true, email: true, roles: true } })
  const by = Object.fromEntries(users.map((u) => [u.email.replace('perf-', '').replace('@example.test', ''), u]))
  const seekers = users.filter((u) => u.email.startsWith('perf-seeker'))

  const house = await prisma.house.create({ data: { ownerId: by.landlord.id, name: 'Perf house', address: 'Perf Street', latitude: 10.77, longitude: 106.7, bankCode: '970436', bankAccountNo: '0123456789' } })
  await prisma.room.createMany({ data: Array.from({ length: N_CONTRACTS }, (_, i) => ({ houseId: house.id, roomNumber: `P${i + 1}`, monthlyRent: 3000000, area: 20, status: 'OCCUPIED' })) })
  const rooms = await prisma.room.findMany({ where: { houseId: house.id }, select: { id: true } })
  await prisma.contract.createMany({ data: rooms.map((r) => ({ roomId: r.id, landlordId: by.landlord.id, tenantId: by.tenant.id, startDate: new Date('2026-01-01'), endDate: new Date('2027-12-31'), monthlyRent: 3000000, status: 'ACTIVE' })) })
  const contracts = await prisma.contract.findMany({ where: { landlordId: by.landlord.id }, select: { id: true } })

  const invoices = []
  for (const c of contracts) {
    for (let m = 1; m <= MONTHS; m++) {
      const mm = String(m).padStart(2, '0')
      invoices.push({ invoiceCode: `PERF-${c.id}-${mm}`, contractId: c.id, periodMonth: `2026-${mm}`, periodStart: new Date(`2026-${mm}-01`), periodEnd: new Date(`2026-${mm}-28`), totalAmount: 3175000, paidAmount: 0, status: 'ISSUED', issuedAt: new Date() })
    }
  }
  for (const part of chunk(invoices, 1000)) await prisma.invoice.createMany({ data: part })
  const invIds = await prisma.invoice.findMany({ where: { contractId: { in: contracts.map((c) => c.id) } }, select: { id: true }, take: 600 })
  await prisma.payment.createMany({ data: invIds.map((i, k) => ({ invoiceId: i.id, amount: 1000000, paymentMethod: 'BANK_TRANSFER', status: k % 2 ? 'PENDING_VERIFICATION' : 'CONFIRMED', confirmed: k % 2 === 0, submittedBy: by.tenant.id })) })

  const ams = [['Máy lạnh', 'Wi-Fi'], ['Wi-Fi'], ['Máy lạnh', 'Ban công', 'Wi-Fi'], ['Chỗ để xe']]
  const posts = Array.from({ length: N_POSTS }, (_, i) => ({
    authorId: by.landlord.id, type: 'FOR_RENT', title: `Perf phòng ${i} khu ${i % 40}`, content: `Mô tả perf ${i} gần trường đại học`,
    price: Math.round(rnd(1.5e6, 9e6) / 1e5) * 1e5, area: Math.round(rnd(15, 55)), location: `Quận ${1 + (i % 12)}, TP.HCM`,
    latitude: rnd(10.70, 10.90), longitude: rnd(106.60, 106.80), blurLocation: true, roomType: 'Studio', amenities: ams[i % 4],
    status: 'PUBLISHED', moderationStatus: 'APPROVED',
  }))
  for (const part of chunk(posts, 1000)) await prisma.post.createMany({ data: part })
  const postRows = await prisma.post.findMany({ where: { authorId: by.landlord.id }, select: { id: true }, orderBy: { id: 'asc' } })

  const convData = Array.from({ length: N_CONV }, (_, i) => ({ postId: postRows[i].id, seekerId: seekers[i % seekers.length].id, ownerId: by.landlord.id }))
  await prisma.conversation.createMany({ data: convData })
  const convs = await prisma.conversation.findMany({ where: { ownerId: by.landlord.id }, select: { id: true, seekerId: true } })
  const msgs = []
  for (const c of convs) for (let k = 0; k < MSGS_PER_CONV; k++) msgs.push({ conversationId: c.id, senderId: k % 2 ? by.landlord.id : c.seekerId, content: `Tin nhắn perf ${k}`, readAt: k < 15 ? new Date() : null })
  for (const part of chunk(msgs, 2000)) await prisma.message.createMany({ data: part })

  const reports = []
  for (let i = 0; i < 500; i++) reports.push({ postId: postRows[i].id, reporterId: seekers[i % seekers.length].id, reason: 'Perf báo cáo', severity: ['LOW', 'MEDIUM', 'HIGH'][i % 3], status: 'OPEN' })
  await prisma.postReport.createMany({ data: reports })

  const tok = (u) => jwt.sign({ id: u.id, email: u.email, roles: u.roles.split(','), tokenVersion: 0 }, SECRET, { expiresIn: '1h' })
  const seeded = { posts: N_POSTS, invoices: invoices.length, contracts: contracts.length, conversations: convs.length, messages: msgs.length, reports: reports.length, seekers: seekers.length }
  console.log('SEEDED', JSON.stringify(seeded), `in ${((performance.now() - t0) / 1000).toFixed(1)}s`)
  return { tokens: { landlord: tok(by.landlord), admin: tok(by.admin), tenant: tok(by.tenant) }, seeded, samplePostId: postRows[10].id }
}

function pct(sorted, p) { return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] }

async function bench(name, path, token) {
  const lat = []
  let errors = 0; const statuses = {}
  let idx = 0
  const headers = token ? { Authorization: `Bearer ${token}` } : {}
  // warm-up
  for (let i = 0; i < 5; i++) await fetch(BASE + path, { headers }).then((r) => r.arrayBuffer())
  const t0 = performance.now()
  async function worker() {
    while (idx < REQUESTS) {
      idx++
      const s = performance.now()
      try {
        const res = await fetch(BASE + path, { headers })
        await res.arrayBuffer()
        if (res.status >= 400) { errors++; statuses[res.status] = (statuses[res.status] || 0) + 1 }
      } catch { errors++ }
      lat.push(performance.now() - s)
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  const total = (performance.now() - t0) / 1000
  lat.sort((a, b) => a - b)
  return { name, path, n: lat.length, errors, statuses, p50: +pct(lat, 50).toFixed(1), p95: +pct(lat, 95).toFixed(1), p99: +pct(lat, 99).toFixed(1), max: +lat[lat.length - 1].toFixed(1), rps: +(lat.length / total).toFixed(1) }
}

async function explain(label, sql) {
  const rows = await prisma.$queryRawUnsafe(`EXPLAIN ${sql}`)
  const r = rows.map((x) => ({ table: x.table, type: x.type, key: x.key, rows: Number(x.rows), extra: x.Extra }))
  console.log('EXPLAIN', label, JSON.stringify(r))
  return r
}

async function main() {
  await cleanup() // in case an earlier aborted run left data
  const { tokens, seeded, samplePostId } = await seed()
  try {
    await prisma.$executeRawUnsafe('ANALYZE TABLE post, invoices, message, conversation, post_report, payments')
    const plans = {}
    plans.feed = await explain('feed', `SELECT id FROM post WHERE status='PUBLISHED' AND moderation_status='APPROVED' ORDER BY id DESC LIMIT 13`)
    plans.priceRange = await explain('feed price range', `SELECT id FROM post WHERE status='PUBLISHED' AND moderation_status='APPROVED' AND price BETWEEN 3000000 AND 5000000 ORDER BY id DESC LIMIT 13`)
    plans.textSearch = await explain('text search (LIKE %x%)', `SELECT id FROM post WHERE status='PUBLISHED' AND (title LIKE '%khu 7%' OR content LIKE '%khu 7%') LIMIT 13`)
    plans.spatial = await explain('spatial', `SELECT p.id, ST_Distance_Sphere(POINT(p.longitude,p.latitude),POINT(106.7,10.77)) d FROM post p WHERE p.status='PUBLISHED' AND p.moderation_status='APPROVED' AND p.latitude IS NOT NULL HAVING d <= 5000`)
    plans.spatialBox = await explain('spatial with bounding box', `SELECT p.id FROM post p WHERE p.status='PUBLISHED' AND p.moderation_status='APPROVED' AND p.latitude BETWEEN 10.725 AND 10.815 AND p.longitude BETWEEN 106.655 AND 106.745`)
    plans.invoices = await explain('owner invoices', `SELECT i.id FROM invoices i JOIN contract c ON c.id=i.contract_id WHERE c.landlord_id=(SELECT id FROM user WHERE email='perf-landlord@example.test') ORDER BY i.id DESC LIMIT 20`)
    plans.inbox = await explain('inbox', `SELECT id FROM conversation WHERE owner_id=(SELECT id FROM user WHERE email='perf-landlord@example.test') ORDER BY last_message_at DESC LIMIT 20`)
    plans.unread = await explain('unread count', `SELECT conversation_id, COUNT(*) FROM message WHERE conversation_id IN (1,2,3) AND sender_id<>1 AND read_at IS NULL GROUP BY conversation_id`)
    plans.reports = await explain('report queue', `SELECT id FROM post_report WHERE status='OPEN' ORDER BY severity, created_at LIMIT 20`)

    // Exactness check: API radius results must equal a brute-force haversine over the same rows (MySQL sphere R=6370986 m)
    {
      const R = 6370986, rad = (d) => (d * Math.PI) / 180
      const hav = (la1, lo1, la2, lo2) => 2 * R * Math.asin(Math.sqrt(Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2))
      const all = await prisma.post.findMany({ where: { status: 'PUBLISHED', moderationStatus: 'APPROVED', latitude: { not: null } }, select: { id: true, latitude: true, longitude: true, amenities: true } })
      for (const [label, km, ams] of [['radius 5km', 5, []], ['radius 2km', 2, []], ['radius 5km + amenities', 5, ['máy lạnh', 'wi-fi']], ['radius 30km', 30, []]]) {
        const expected = all.filter((p) => hav(10.77, 106.70, Number(p.latitude), Number(p.longitude)) <= km * 1000 && ams.every((a) => (Array.isArray(p.amenities) ? p.amenities : []).some((x) => String(x).toLowerCase().includes(a)))).length
        let url = `${BASE}/api/v1/posts?limit=1&lat=10.77&lng=106.70&radiusKm=${km}`
        if (ams.length) url += `&amenities=${encodeURIComponent(ams.join(','))}`
        const j = await (await fetch(url)).json()
        const got = j.data?.total ?? j.total ?? j.meta?.total
        console.log(`EXACT ${label}: api=${got} brute=${expected} ${got === expected ? 'MATCH' : 'MISMATCH'}`)
      }
    }
    const checks = [
      ['health', '/api/health', null],
      ['feed (page 1, limit 12)', '/api/v1/posts?limit=12', null],
      ['feed + price/area filter', '/api/v1/posts?limit=12&minPrice=3000000&maxPrice=5000000&minArea=20&maxArea=40', null],
      ['feed text search', `/api/v1/posts?limit=12&q=${encodeURIComponent('khu 7')}`, null],
      ['feed radius 5km (ST_Distance_Sphere)', '/api/v1/posts?limit=12&lat=10.77&lng=106.70&radiusKm=5', null],
      ['feed radius 5km + amenities', `/api/v1/posts?limit=12&lat=10.77&lng=106.70&radiusKm=5&amenities=${encodeURIComponent('Máy lạnh,Wi-Fi')}`, null],
      ['post detail', `/api/v1/posts/${samplePostId}`, null],
      ['owner invoices (3000 rows)', '/api/v1/invoices/owner?limit=20', tokens.landlord],
      ['owner payments queue', '/api/v1/payments/owner?unreconciled=true', tokens.landlord],
      ['chat inbox (400 conversations)', '/api/v1/chat/conversations?limit=20', tokens.landlord],
      ['admin report queue (500 reports)', '/api/v1/ops/reports?status=OPEN&limit=20', tokens.admin],
    ]
    const results = []
    for (const [name, path, token] of checks) {
      const r = await bench(name, path, token)
      results.push(r)
      console.log(`BENCH ${r.name.padEnd(40)} n=${r.n} err=${r.errors} p50=${r.p50}ms p95=${r.p95}ms p99=${r.p99}ms max=${r.max}ms rps=${r.rps}`)
    }
    console.log('RESULT_JSON', JSON.stringify({ seeded, requests: REQUESTS, concurrency: CONCURRENCY, results, plans }))
  } finally {
    await cleanup()
    const left = await prisma.user.count({ where: { email: { startsWith: 'perf-' } } })
    console.log('CLEANUP perf users left:', left)
    await prisma.$disconnect()
  }
}

main().catch(async (e) => { console.error(e); try { await cleanup() } catch {} ; process.exit(1) })

