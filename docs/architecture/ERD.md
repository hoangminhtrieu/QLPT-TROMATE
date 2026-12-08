# TrọMate ERD & Data Model

**US-007** | Epic E01 | Sprint 01 | 2026-12-08
**Scope**: Design document only. No migration in this US. Schema entities will be implemented per-US via `prisma migrate dev` as each Sprint's US lands.

---

## 1. Design Principles

1. **MySQL 8.x + Prisma** — snake_case tables, camelCase in schema, `@@map` everywhere.
2. **Soft references avoided** — FKs with explicit `onDelete` on every relation.
3. **Snapshot pattern** — invoices copy contract/rate data at issue time.
4. **Timestamps** — `id, created_at, updated_at` on every table.
5. **PII encryption** — CCCD stored encrypted at application level, never in plain columns.

---

## 2. Entity Overview (MVP — Sprints 02–10)

| # | Entity | Purpose | Sprint |
|---|--------|---------|--------|
| 1 | User | Accounts, multi-role | 02 |
| 2 | House | Khu trọ | 03 |
| 3 | UtilityRate | Giá điện/nước theo house, effective-dated | 03 |
| 4 | ServiceFee | Phí dịch vụ cố định theo house | 03 |
| 5 | Room | Phòng, trạng thái | 04 |
| 6 | RoomPhoto | Ảnh phòng | 04 |
| 7 | Amenity | Tiện nghi ( danh mục dùng chung) | 04 |
| 8 | RoomAmenity | N-N Room↔Amenity | 04 |
| 9 | Asset | Tài sản trong phòng | 04 |
| 10 | Contract | Hợp đồng thuê | 05 |
| 11 | ContractTenant | N-N Contract↔User (tenant) | 05 |
| 12 | TenantDocument | CCCD/docs, encrypted | 05 |
| 13 | Meter | Công tơ điện/nước theo room | 06 |
| 14 | MeterReading | Số chỉ kỳ | 06 |
| 15 | Invoice | Hóa đơn | 07 |
| 16 | InvoiceItem | Line items (snapshot) | 07 |
| 17 | Payment | Thanh toán + VietQR | 08 |
| 18 | Post | Tin đăng / bài viết | 09 |
| 19 | PostPhoto | Ảnh bài đăng | 09 |
| 20 | Comment | Bình luận cây | 09 |
| 21 | Like / SavedPost | Tương tác | 09 |
| 22 | HouseCollaborator | CTV gán vào house | 10 |
| 23 | ListingRoomLink | Room ↔ Post (Vacancy Evidence) | 10 |
| 24 | ReferralHistory | CTV referral tracking | 10 |

R2 (Sprint 11–12): Conversation, Message, Report, MaintenanceRequest, AuditLog (mở rộng).

---

## 3. ERD (Mermaid)

```mermaid
erDiagram
    User ||--o{ House : "owns"
    User ||--o{ ContractTenant : "tenant of"
    User ||--o{ Post : "authors"
    User ||--o{ HouseCollaborator : "collaborates"
    User ||--o{ Payment : "pays"
    User ||--o{ Comment : "writes"
    User ||--o{ SavedPost : "saves"

    House ||--o{ Room : "contains"
    House ||--o{ UtilityRate : "rates"
    House ||--o{ ServiceFee : "fees"
    House ||--o{ HouseCollaborator : "assigned"

    Room ||--o{ RoomPhoto : "photos"
    Room ||--o{ RoomAmenity : "has"
    Room ||--o{ Asset : "contains"
    Room ||--o{ Meter : "meters"
    Room ||--o{ Contract : "leased by"
    Room ||--o{ ListingRoomLink : "listed via"

    Amenity ||--o{ RoomAmenity : "referenced by"
    Contract ||--o{ ContractTenant : "tenants"
    Contract ||--o{ TenantDocument : "documents"
    Contract ||--o{ Invoice : "billed"

    Meter ||--o{ MeterReading : "readings"

    Invoice ||--o{ InvoiceItem : "line items"
    Invoice ||--o{ Payment : "settled by"

    Post ||--o{ PostPhoto : "photos"
    Post ||--o{ Comment : "comments"
    Post ||--o{ SavedPost : "saved"
    Post ||--o{ ListingRoomLink : "links room"

    UtilityRate {
        int id PK
        int houseId FK
        string type "ELECTRIC|WATER"
        decimal price
        date effectiveFrom
        date effectiveTo
    }
```

---

## 4. Detailed Entity Definitions (MVP)

### 4.1 User (Sprint 02)
```prisma
model User {
  id           Int       @id @default(autoincrement())
  email        String    @unique @db.VarChar(255)
  phone        String?   @unique @db.VarChar(20)
  passwordHash String    @map("password_hash") @db.VarChar(255)
  fullName     String    @map("full_name") @db.VarChar(100)
  roles        String    @db.VarChar(100) // comma-separated: LANDLORD,TENANT,... (multi-role)
  status       String    @default("ACTIVE") @db.VarChar(20)
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  @@map("user")
}
```

### 4.2 House (Sprint 03)
```prisma
model House {
  id              Int       @id @default(autoincrement())
  ownerId         Int       @map("owner_id")
  name            String    @db.VarChar(100)
  address         String    @db.VarChar(255)
  lat             Decimal?  @db.Decimal(10, 7)
  lng             Decimal?  @db.Decimal(10, 7)
  electricRate    Decimal?  @db.Decimal(10, 2) // fallback if UtilityRate empty
  waterRate       Decimal?  @db.Decimal(10, 2)
  bankAccountNo   String?   @map("bank_account_no") @db.VarChar(30) // VietQR
  bankCode        String?   @map("bank_code") @db.VarChar(20)
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  @@index([ownerId])
  @@map("house")
}
```

### 4.3 UtilityRate (Sprint 03 — effective-dated pricing)
```prisma
model UtilityRate {
  id            Int       @id @default(autoincrement())
  houseId       Int       @map("house_id")
  type          String    @db.VarChar(10)   // ELECTRIC | WATER
  price         Decimal   @db.Decimal(10, 2) // VND per unit
  effectiveFrom DateTime  @map("effective_from")
  effectiveTo   DateTime? @map("effective_to")

  @@unique([houseId, type, effectiveFrom])
  @@index([houseId, type])
  @@map("utility_rate")
}
```

### 4.4 Room (Sprint 04)
```prisma
model Room {
  id          Int      @id @default(autoincrement())
  houseId     Int      @map("house_id")
  roomNumber  String   @map("room_number") @db.VarChar(20)
  status      String   @default("AVAILABLE") @db.VarChar(15) // AVAILABLE | OCCUPIED | MAINTENANCE
  monthlyRent Decimal  @map("monthly_rent") @db.Decimal(12, 2)
  area        Decimal? @db.Decimal(8, 2) // m²
  maxTenants  Int      @default(2) @map("max_tenants")
  isHidden    Boolean  @default(false) @map("is_hidden") // hide from listings
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  @@unique([houseId, roomNumber])
  @@index([houseId, status])
  @@map("room")
}
```

### 4.5 Contract (Sprint 05)
```prisma
model Contract {
  id            Int       @id @default(autoincrement())
  roomId        Int       @map("room_id")
  status        String    @db.VarChar(20) // DRAFT | ACTIVE | ENDED | TERMINATED
  startDate     DateTime  @map("start_date")
  endDate       DateTime  @map("end_date")
  monthlyRent   Decimal   @map("monthly_rent") @db.Decimal(12, 2) // at signing
  deposit       Decimal   @default(0) @db.Decimal(12, 2)
  billingDay    Int       @default(1) @map("billing_day") // 1-28
  note          String?   @db.Text
  createdBy     Int       @map("created_by")
  activatedAt   DateTime? @map("activated_at")
  endedAt       DateTime? @map("ended_at")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  @@index([roomId, status])
  @@index([roomId, startDate, endDate])
  @@map("contract")
}
```

### 4.6 ContractTenant (N-N, Sprint 05)
```prisma
model ContractTenant {
  id         Int    @id @default(autoincrement())
  contractId Int    @map("contract_id")
  userId     Int    @map("user_id")
  isPrimary  Boolean @default(false) @map("is_primary")

  @@unique([contractId, userId])
  @@map("contract_tenant")
}
```

### 4.7 Meter & MeterReading (Sprint 06)
```prisma
model Meter {
  id        Int      @id @default(autoincrement())
  roomId    Int      @map("room_id")
  type      String   @db.VarChar(10) // ELECTRIC | WATER
  code      String?  @db.VarChar(50)
  status    String   @default("ACTIVE") @db.VarChar(15) // ACTIVE | REPLACED
  replacedAt DateTime? @map("replaced_at")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@index([roomId, type, status])
  @@map("meter")
}

model MeterReading {
  id              Int      @id @default(autoincrement())
  meterId         Int      @map("meter_id")
  readingDate     DateTime @map("reading_date")
  previousValue   Decimal  @map("previous_value") @db.Decimal(12, 2)
  currentValue    Decimal  @map("current_value") @db.Decimal(12, 2)
  rateSnapshot    Decimal  @map("rate_snapshot") @db.Decimal(10, 2) // price at reading date
  createdBy       Int      @map("created_by")
  createdAt       DateTime @default(now()) @map("created_at")

  @@unique([meterId, readingDate])
  @@index([meterId, readingDate])
  @@map("meter_reading")
}
```

### 4.8 Invoice & InvoiceItem (Sprint 07 — snapshot immutable)
```prisma
model Invoice {
  id              Int       @id @default(autoincrement())
  contractId      Int       @map("contract_id")
  status          String    @db.VarChar(15) // DRAFT | ISSUED | PAID | VOID
  periodStart     DateTime  @map("period_start")
  periodEnd       DateTime  @map("period_end")
  dueDate         DateTime  @map("due_date")
  totalAmount     Decimal   @map("total_amount") @db.Decimal(12, 2)
  paidAmount      Decimal   @default(0) @map("paid_amount") @db.Decimal(12, 2)
  snapshot        Json      @map("snapshot") // full snapshot at issue
  issuedAt        DateTime? @map("issued_at")
  voidedAt        DateTime? @map("voided_at")
  voidReason      String?   @map("void_reason") @db.VarChar(255)
  createdBy       Int       @map("created_by")
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  @@unique([contractId, periodStart, periodEnd]) // no duplicate per period
  @@index([contractId, status])
  @@map("invoice")
}

model InvoiceItem {
  id          Int     @id @default(autoincrement())
  invoiceId   Int     @map("invoice_id")
  type        String  @db.VarChar(20) // RENT | ELECTRIC | WATER | SERVICE | SURCHARGE | DISCOUNT
  description String  @db.VarChar(255)
  quantity    Decimal @db.Decimal(12, 2)
  unitPrice   Decimal @map("unit_price") @db.Decimal(12, 2)
  amount      Decimal @db.Decimal(12, 2)

  @@index([invoiceId])
  @@map("invoice_item")
}
```

### 4.9 Payment (Sprint 08 — VietQR distinct from confirmed payment)
```prisma
model Payment {
  id            Int       @id @default(autoincrement())
  invoiceId     Int       @map("invoice_id")
  userId        Int       @map("user_id") // payer
  status        String    @db.VarChar(20) // PENDING_VERIFICATION | CONFIRMED | REJECTED
  method        String    @db.VarChar(20) // BANK_QR | CASH | BANK_TRANSFER
  amount        Decimal   @db.Decimal(12, 2)
  qrPayload     String?   @map("qr_payload") @db.VarChar(255) // VietQR generated content
  qrGeneratedAt DateTime? @map("qr_generated_at") // VietQR CREATED ≠ PAID
  confirmedBy   Int?      @map("confirmed_by") // landlord who verified
  confirmedAt   DateTime? @map("confirmed_at")
  transactionRef String?  @map("transaction_ref") @db.VarChar(100) // bank ref
  note          String?   @db.VarChar(255)
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  @@index([invoiceId, status])
  @@index([userId])
  @@map("payment")
}
```

### 4.10 Post & ListingRoomLink (Sprint 09–10)
```prisma
model Post {
  id        Int      @id @default(autoincrement())
  authorId  Int      @map("author_id")
  type      String   @db.VarChar(20) // FOR_RENT | ROOMMATE | REVIEW
  title     String   @db.VarChar(150)
  content   String   @db.Text
  status    String   @default("PUBLISHED") @db.VarChar(15) // PUBLISHED | HIDDEN | CLOSED
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@index([type, status, createdAt])
  @@map("post")
}

model ListingRoomLink {
  id         Int      @id @default(autoincrement())
  roomId     Int      @map("room_id")
  postId     Int      @map("post_id")
  isPrimary  Boolean  @default(false) @map("is_primary")

  @@unique([roomId, postId])
  @@map("listing_room_link")
}

model HouseCollaborator {
  id        Int      @id @default(autoincrement())
  houseId   Int      @map("house_id")
  userId    Int      @map("user_id")
  status    String   @default("ACTIVE") @db.VarChar(15)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@unique([houseId, userId])
  @@map("house_collaborator")
}
```

---

## 5. Foreign Key & Delete Rules

| Relation | onDelete | Rationale |
|----------|----------|-----------|
| House.owner → User | Restrict | Cannot delete user with active houses |
| Room.house → House | Cascade | Rooms die with house |
| Contract.room → Room | Restrict | Must end contracts before deleting room |
| ContractTenant.contract → Contract | Cascade | M-N join |
| Meter.room → Room | Cascade | Meters die with room |
| MeterReading.meter → Meter | Restrict | Historical readings preserved |
| Invoice.contract → Contract | Restrict | Financial records retained |
| InvoiceItem.invoice → Invoice | Cascade | Line items die with invoice |
| Payment.invoice → Invoice | Restrict | Payment records retained |
| Post.author → User | Restrict | Posts retained (soft-hide) |
| ListingRoomLink.room/post | Cascade | Link-only |
| HouseCollaborator.house/user | Cascade | Assignment-only |

---

## 6. Index Strategy

- Every FK indexed (see above per-model).
- `room (houseId, status)` — room-status filter by house, the most common query.
- `contract (roomId, startDate, endDate)` — overlap check query.
- `invoice (contractId, periodStart, periodEnd)` UNIQUE — duplicate-period guard.
- `post (type, status, createdAt)` — newsfeed listing.
- `payment (userId)` + `payment (invoiceId, status)` — tenant payment view, landlord verification queue.

---

## 7. Implementation Phasing (schema per Sprint)

| Sprint | Tables to migrate | US |
|--------|-------------------|-----|
| 02 | user | auth US |
| 03 | house, utility_rate, service_fee | house config US |
| 04 | room, room_photo, amenity, room_amenity, asset | room US |
| 05 | contract, contract_tenant, tenant_document | contract US |
| 06 | meter, meter_reading | utility US |
| 07 | invoice, invoice_item | billing US |
| 08 | payment | VietQR US |
| 09 | post, post_photo, comment, saved_post | marketplace US |
| 10 | house_collaborator, listing_room_link, referral_history | sync/CTV US |
| 11-12 | conversation, message, report, maintenance_request | R2 |

Each phase: `npx prisma migrate dev --name <phase>_<entity>` after US analysis confirms fields. This ERD is the reference; the per-US implementation may refine field details, but **table names, key relationships, and unique constraints must not drift** without a DECISIONS.md entry.
