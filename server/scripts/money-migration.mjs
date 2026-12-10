// Money-column migration safety tool (FLOAT/DOUBLE -> DECIMAL(12,2)).
//   node scripts/money-migration.mjs snapshot <out.json>      read-only: counts, sums, per-row values, preflight issues
//   node scripts/money-migration.mjs compare <before.json>    read-only: snapshot now and diff against <before.json>
//   node scripts/money-migration.mjs seed-rehearsal           WRITES synthetic rows; only allowed on a *_test database
//   node scripts/money-migration.mjs cleanup-rehearsal        deletes the synthetic rows; only allowed on a *_test database
// The target database is taken from DATABASE_URL (server/.env unless the variable is already set).
import 'dotenv/config'
import fs from 'node:fs'
import { Prisma, PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const [mode, file] = process.argv.slice(2)
const dbName = (process.env.DATABASE_URL ?? '').split('?')[0].split('/').pop()
const hostPort = (process.env.DATABASE_URL ?? '').replace(/^.*@/, '').split('/')[0]
const TABLES = {
  invoices: ['total_amount', 'paid_amount'],
  invoice_items: ['quantity', 'unit_price', 'amount'],
  payments: ['amount'],
}
const MAX = 1e10 // DECIMAL(12,2) holds |v| < 10^10
const REHEARSAL = 'rehearsal-money'

console.log(`target: ${hostPort}/${dbName}`)
const q = (sql) => prisma.$queryRawUnsafe(sql)
const norm = (v) => (v === null || v === undefined ? null : typeof v === 'number' ? v.toFixed(2) : new Prisma.Decimal(v).toFixed(2))
const cents = (s) => BigInt(s.replace('.', ''))

async function snapshot() {
  const snap = { db: `${hostPort}/${dbName}`, takenAt: new Date().toISOString(), tables: {}, issues: [], columnTypes: {} }
  for (const [table, cols] of Object.entries(TABLES)) {
    const types = await q(
      `SELECT COLUMN_NAME AS c, COLUMN_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '${table}' AND COLUMN_NAME IN (${cols.map((c) => `'${c}'`).join(',')})`,
    )
    snap.columnTypes[table] = Object.fromEntries(types.map((r) => [r.c, r.t]))
    const rows = await q(`SELECT id, ${cols.map((c) => `\`${c}\``).join(', ')} FROM \`${table}\` ORDER BY id`)
    const sums = Object.fromEntries(cols.map((c) => [c, 0n]))
    const byId = {}
    for (const r of rows) {
      byId[r.id] = {}
      for (const c of cols) {
        const raw = r[c]
        byId[r.id][c] = norm(raw)
        if (raw !== null) sums[c] += cents(norm(raw))
        if (typeof raw === 'number') {
          if (Number(raw.toFixed(2)) !== raw) snap.issues.push({ table, id: r.id, column: c, value: raw, problem: 'more than 2 decimals: DECIMAL(12,2) would round it' })
          if (Math.abs(raw) >= MAX) snap.issues.push({ table, id: r.id, column: c, value: raw, problem: 'out of DECIMAL(12,2) range' })
          // FLOAT is single precision: integers above 2^24 were already rounded when they were written, and the driver
          // shows a shortened value while the stored one differs (e.g. 123456789 is stored as 123456792).
          if (String(snap.columnTypes[table][c] ?? '').startsWith('float') && Math.abs(raw) >= 16_777_216) {
            snap.issues.push({ table, id: r.id, column: c, value: raw, problem: 'FLOAT value above 2^24: precision was already lost when written; original amount cannot be recovered' })
          }
        }
      }
    }
    snap.tables[table] = { rowCount: rows.length, sumsCents: Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, v.toString()])), rows: byId }
  }
  const dups = await q("SELECT contract_id, period_month, COUNT(*) AS n FROM invoices WHERE status <> 'VOID' GROUP BY contract_id, period_month HAVING n > 1")
  for (const d of dups) snap.issues.push({ table: 'invoices', problem: `duplicate effective invoices for contract ${d.contract_id} period ${d.period_month}` })
  return snap
}

function report(snap) {
  for (const [t, d] of Object.entries(snap.tables)) console.log(`  ${t}: rows=${d.rowCount} sums(cents)=${JSON.stringify(d.sumsCents)} types=${JSON.stringify(snap.columnTypes[t])}`)
  console.log(`  preflight issues: ${snap.issues.length}`)
  for (const i of snap.issues) console.log('   -', JSON.stringify(i))
}

async function compare(beforeFile) {
  const before = JSON.parse(fs.readFileSync(beforeFile, 'utf8'))
  const after = await snapshot()
  let bad = 0
  for (const t of Object.keys(TABLES)) {
    const b = before.tables[t], a = after.tables[t]
    if (b.rowCount !== a.rowCount) { bad++; console.log(`MISMATCH ${t}: row count ${b.rowCount} -> ${a.rowCount}`) }
    for (const [id, cols] of Object.entries(b.rows)) {
      for (const [c, v] of Object.entries(cols)) {
        const w = a.rows[id]?.[c]
        if (v !== w) { bad++; console.log(`MISMATCH ${t}#${id}.${c}: before ${v} -> after ${w}`) }
      }
    }
    for (const [c, v] of Object.entries(b.sumsCents)) {
      if (v !== a.sumsCents[c]) console.log(`  note ${t}.${c} sum(cents) ${v} -> ${a.sumsCents[c]}`)
    }
  }
  console.log('after types:', JSON.stringify(after.columnTypes))
  console.log(bad === 0 ? 'COMPARE OK: every row identical at 2 decimals' : `COMPARE FOUND ${bad} MISMATCH(ES)`)
  process.exitCode = bad === 0 ? 0 : 2
}

function requireTestDb() {
  if (!/_test$/.test(dbName ?? '')) throw new Error(`refusing to write synthetic rows to non-test database "${dbName}"`)
}

async function seedRehearsal() {
  requireTestDb()
  const user = await prisma.user.create({ data: { email: `${REHEARSAL}-owner@example.test`, fullName: 'Rehearsal', passwordHash: 'x', roles: 'LANDLORD' } })
  const house = await prisma.house.create({ data: { ownerId: user.id, name: `${REHEARSAL}-house`, address: 'x' } })
  const room = await prisma.room.create({ data: { houseId: house.id, roomNumber: 'R1', monthlyRent: 1 } })
  const contract = await prisma.contract.create({
    data: { roomId: room.id, landlordId: user.id, tenantId: user.id, startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'), monthlyRent: 1, deposit: 0, status: 'ACTIVE' },
  })
  const mk = (n, total, paid, status = 'ISSUED') =>
    prisma.invoice.create({
      data: { invoiceCode: `${REHEARSAL}-${n}`, contractId: contract.id, periodMonth: `2025-${String(n).padStart(2, '0')}`, periodStart: new Date('2025-01-01'), periodEnd: new Date('2025-01-31'), totalAmount: total, paidAmount: paid, status },
    })
  // awkward-but-realistic values: whole dong, binary-noise decimals, a 10-billion-boundary value, and zero
  const inv = [await mk(1, 3_285_000, 0), await mk(2, 123_456_789, 123_456_789, 'PAID'), await mk(3, 100000.1 + 0.2, 0.1 + 0.2), await mk(4, 0, 0), await mk(5, 9_999_999_999, 1)]
  const item = (invoiceId, quantity, unitPrice, amount) => prisma.invoiceItem.create({ data: { invoiceId, itemType: 'OTHER', description: 'rehearsal', quantity, unitPrice, amount } })
  await item(inv[0].id, 50, 3500, 175_000)
  await item(inv[1].id, 1, 123_456_789, 123_456_789)
  await item(inv[2].id, 12.5, 3500, 43_750)
  await item(inv[3].id, 0, 0, 0)
  await item(inv[4].id, 12.345, 3500, 43_207.5) // 3-decimal quantity: DECIMAL(12,2) must be flagged by preflight
  // FLOAT column: values above 2^24 were already corrupted by single precision when they were written
  for (const [n, amount] of [[0, 1_000_000], [1, 20_000_000], [1, 123_456_789], [2, 0.1]]) {
    await prisma.payment.create({ data: { invoiceId: inv[n].id, amount, paymentMethod: 'BANK' } })
  }
  console.log('seeded 5 invoices, 5 items, 4 payments')
}

async function cleanupRehearsal() {
  requireTestDb()
  const users = await prisma.user.findMany({ where: { email: { startsWith: REHEARSAL } }, select: { id: true } })
  const ids = users.map((u) => u.id)
  await prisma.invoice.deleteMany({ where: { contract: { landlordId: { in: ids } } } })
  await prisma.contract.deleteMany({ where: { landlordId: { in: ids } } })
  await prisma.house.deleteMany({ where: { ownerId: { in: ids } } })
  await prisma.user.deleteMany({ where: { id: { in: ids } } })
  console.log(`cleaned ${ids.length} rehearsal owner(s)`)
}

try {
  if (mode === 'snapshot') { const s = await snapshot(); report(s); fs.writeFileSync(file, JSON.stringify(s, null, 2)); console.log(`saved ${file}`) }
  else if (mode === 'compare') await compare(file)
  else if (mode === 'seed-rehearsal') await seedRehearsal()
  else if (mode === 'cleanup-rehearsal') await cleanupRehearsal()
  else console.log('usage: snapshot <out.json> | compare <before.json> | seed-rehearsal | cleanup-rehearsal')
} finally {
  await prisma.$disconnect()
}
