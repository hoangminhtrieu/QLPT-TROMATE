# TrọMate Business Rules

**US-007** | 2026-12-08
These rules are binding across all Sprints. Any deviation requires a DECISIONS.md entry and user approval.

---

## 1. Status Transition Rules

### Room Status
```
AVAILABLE → OCCUPIED      (on Contract ACTIVE)
OCCUPIED  → AVAILABLE      (on Contract ENDED / TERMINATED)
ANY       → MAINTENANCE    (manual by landlord)
MAINTENANCE → AVAILABLE   (manual by landlord)
```
- Transition `AVAILABLE → OCCUPIED` and its reverse are **always** paired with a contract status change inside a single Prisma transaction.
- An `OCCUPIED` room cannot be listed FOR_RENT (Post system must reject or auto-close listing).

### Contract Status
```
DRAFT → ACTIVE        (landlord activates — atomic with Room.status = OCCUPIED)
ACTIVE → ENDED        (auto on endDate, or landlord marks end early)
ACTIVE → TERMINATED   (early termination by landlord)
DRAFT → CANCELLED     (discard)
```
- **No two ACTIVE contracts for the same room at overlapping dates**.
- Overlap check query before activating:
  ```sql
  SELECT 1 FROM contract
  WHERE room_id = ? AND status = 'ACTIVE'
    AND start_date < new_end_date AND end_date > new_start_date
  LIMIT 1
  ```
- Contract activation must run in `prisma.$transaction()` with Room update.

### Invoice Status
```
DRAFT → ISSUED    (landlord confirms and issues)
ISSUED → PAID     (all payments confirmed and sum = totalAmount)
ISSUED → VOID     (landlord voids with mandatory voidReason)
```
- Once ISSUED, **InvoiceItem rows are immutable** (no UPDATE/DELETE allowed).
- Once ISSUED, **Invoice.snapshot JSON is immutable**.
- Duplicate guard: UNIQUE constraint on (contractId, periodStart, periodEnd).

### Payment Status
```
PENDING_VERIFICATION → CONFIRMED   (landlord verifies bank statement)
PENDING_VERIFICATION → REJECTED    (landlord rejects)
```
- **Generating a VietQR (qrPayload, qrGeneratedAt)** does NOT set status to CONFIRMED.
- Only a manual action by a user with confirmedBy populated and confirmedAt set transitions to CONFIRMED.
- Invoice.paidAmount is updated only when a Payment is CONFIRMED.

### Meter / MeterReading Integrity
- `currentValue >= previousValue` unless a "meter reset" reading is flagged with a note.
- One ACTIVE meter per (roomId, type). Replacing a meter sets old to `status = 'REPLACED'` and `replacedAt`.
- `rateSnapshot` on MeterReading stores the rate effective at readingDate (from UtilityRate — query by houseId + type + effectiveFrom ≤ readingDate, latest row).

---

## 2. Ownership & Authorization Rules

| Resource | Owner | Rule |
|----------|-------|------|
| House | User with LANDLORD role, House.ownerId | Only owner may CRUD house/rooms/contracts/invoices |
| Room | Via House.ownerId | Same as house |
| Contract | Via House.ownerId | Only owner activates, terminates, issues invoices |
| Invoice | Via Contract → House.ownerId | Owner issues/voids; tenant reads own only |
| Payment | Invoice owner confirms; tenant creates PENDING | Never auto-confirm |
| HouseCollaborator | House.ownerId | Owner invites/removes CTV |
| Post | Post.authorId | Author edits/hides; landlord for FOR_RENT posts |

**Collaborator (CTV) access matrix**:
| Resource | CTV access |
|----------|-----------|
| Room inventory (non-sensitive) | ✅ READ |
| Room status | ✅ READ |
| Contract details | ❌ DENIED |
| Invoice data | ❌ DENIED |
| Tenant PII (name, CCCD, phone) | ❌ DENIED |
| Create/edit Post for assigned house | ✅ WRITE |

Every API endpoint serving landlord resources must verify:
```typescript
const house = await prisma.house.findFirst({ where: { id, ownerId: req.user.id } })
if (!house) return 403
```

---

## 3. Data Protection Rules

- **CCCD / ID numbers**: Application-layer encryption before INSERT; decryption only on explicit authorized retrieval. Never returned in list endpoints.
- **Bank account numbers** (House.bankAccountNo): Masked in non-owner responses (`****1234`).
- **Phone numbers**: Only shown to house owner and to the tenant themselves.
- **Passwords**: bcrypt, cost ≥ 10. `passwordHash` never returned in any response.

---

## 4. Concurrency & Atomicity

| Operation | Must be atomic |
|-----------|---------------|
| Activate contract + set room OCCUPIED | `prisma.$transaction()` |
| Issue invoice + freeze snapshot | `prisma.$transaction()` |
| Confirm payment + update Invoice.paidAmount | `prisma.$transaction()` |
| Replace meter + set old REPLACED | `prisma.$transaction()` |
| Delete house + cascade rooms | Prisma cascade (no extra tx needed) |

---

## 5. 1-Click Sync Rules (Sprint 10)

- **Source**: Only rooms with status = `AVAILABLE` and `isHidden = false` can be synced to a Post.
- **ListingRoomLink** creates the connection between a Room and a Post (Vacancy Evidence).
- When room becomes OCCUPIED, all linked Posts with type = FOR_RENT must auto-transition to `status = CLOSED`.
- Collaborators may create Posts for assigned houses, referencing only available rooms.
- Referral tracking: `referral_history` records when a seeker contacts a landlord via a CTV's post.

---

## 6. Validation Constraints (enforced server-side — not just DB)

| Field | Constraint |
|-------|-----------|
| Contract.startDate | Must be a future or today date at creation |
| Contract.endDate | Must be > startDate |
| Contract.billingDay | 1–28 (avoid month-end edge cases) |
| MeterReading.currentValue | ≥ previousValue (unless reset flagged) |
| Invoice.periodStart | Must match a valid contract period |
| Payment.amount | > 0, ≤ Invoice.totalAmount − Invoice.paidAmount |
| Room.monthlyRent | > 0 |
| UtilityRate.price | > 0 |
| User.email | Valid format, lowercase, unique |

---

## 7. Notes for Future Sprints

- **Search (E11)**: `Room` and `Post` will need full-text or spatial index — defer to Sprint 11; add `POINT` column to House when needed.
- **Chat (E11)**: `Conversation` and `Message` tables are R2; Socket.io room-based.
- **Maintenance requests (E12)**: Separate table `maintenance_request (roomId, tenantId, status, description)`.
- **Audit log**: For sensitive operations (CCCD access, payment confirmation, contract termination) an `audit_log` table should be added in Sprint 07–08 when those flows are implemented.
