# TrọMate — Technical Decisions

**Project**: PropTech All-in-One (TrọMate)
**Purpose**: Record architectural decisions and rationale (ADR format)

---

## Overview

This document records all significant technical decisions made during the TrọMate project development. Each decision follows the Architecture Decision Record (ADR) format.

---

## Decision Log

### ADR-001: Use Modular Monolith Architecture

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need to choose application architecture (monolith vs microservices)

**Decision**: Use Modular Monolith architecture

**Rationale**:
- Project scope is well-defined (125 US)
- Single team developing the system
- Easier to develop and deploy initially
- Can refactor to microservices later if needed
- Reduces operational complexity
- Faster development for MVP

**Consequences**:
- ✅ Simpler deployment and operations
- ✅ Easier debugging and testing
- ✅ Better performance (no network overhead)
- ⚠️ Must maintain clear module boundaries
- ⚠️ Risk of coupling if not disciplined

**Alternatives Considered**:
- Microservices: Rejected due to unnecessary complexity for initial launch
- Serverless: Rejected due to cold start issues and complexity

---

### ADR-002: Use Prisma ORM for Database Access

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need ORM for database access and schema management

**Decision**: Use Prisma ORM with MySQL

**Rationale**:
- Type-safe database queries (TypeScript integration)
- Automatic migration generation
- Excellent developer experience
- Prevents SQL injection by default
- Good documentation and community

**Consequences**:
- ✅ Type safety reduces bugs
- ✅ Migrations are version controlled
- ✅ Schema is single source of truth
- ⚠️ Learning curve for team
- ⚠️ Some complex queries may need raw SQL

**Alternatives Considered**:
- TypeORM: Good but less type-safe than Prisma
- Sequelize: Older, less modern API
- Raw SQL: Too error-prone, no type safety

---

### ADR-003: Store JWT in httpOnly Cookies

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need secure session/token storage for authentication

**Decision**: Store JWT tokens in httpOnly cookies (not localStorage)

**Rationale**:
- HttpOnly cookies cannot be accessed by JavaScript (XSS protection)
- Cookies sent automatically with requests
- More secure than localStorage for authentication tokens
- Industry best practice

**Consequences**:
- ✅ Protected against XSS attacks
- ✅ Automatic token inclusion in requests
- ⚠️ Requires CORS configuration
- ⚠️ Need CSRF protection for state-changing operations

**Alternatives Considered**:
- localStorage: Rejected due to XSS vulnerability
- sessionStorage: Same XSS issue as localStorage
- In-memory only: Would lose auth on page refresh

---

### ADR-004: Use React with Vite (not Create React App)

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need build tool for React frontend

**Decision**: Use Vite as build tool (not Create React App)

**Rationale**:
- Much faster dev server and HMR
- Create React App is deprecated/unmaintained
- Better ESM support
- Modern and actively maintained
- Smaller bundle sizes

**Consequences**:
- ✅ Faster development experience
- ✅ Future-proof choice
- ✅ Better performance
- ⚠️ Some legacy tutorials use CRA (need to adapt)

**Alternatives Considered**:
- Create React App: Rejected (deprecated)
- Next.js: Overkill for SPA, adds SSR complexity
- Webpack: More complex configuration than Vite

---

### ADR-005: Use Tailwind CSS for Styling

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need CSS framework/approach for consistent UI

**Decision**: Use Tailwind CSS utility-first framework

**Rationale**:
- Rapid UI development with utility classes
- Consistent design system via configuration
- Purges unused CSS automatically
- Good documentation
- Large ecosystem of components

**Consequences**:
- ✅ Fast UI development
- ✅ Consistent spacing and colors
- ✅ Small production bundle
- ⚠️ HTML can look verbose
- ⚠️ Learning curve for utility-first approach

**Alternatives Considered**:
- CSS Modules: More verbose, manual consistency
- Styled Components: Runtime overhead, more code
- Bootstrap: Less flexible, opinionated styling

---

### ADR-006: Encrypt CCCD at Application Level

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need to store sensitive ID documents (CCCD) securely

**Decision**: Encrypt CCCD numbers at application level before storing in database

**Rationale**:
- CCCD is highly sensitive personal data
- Database-level encryption is not enough (DBA can access)
- Application-level encryption with key management
- Audit all access to CCCD data

**Consequences**:
- ✅ Enhanced security for sensitive data
- ✅ Compliance with privacy requirements
- ✅ Access can be audited
- ⚠️ Requires secure key management
- ⚠️ Cannot search/filter by encrypted fields

**Implementation**:
- Use AES-256 encryption
- Store encryption key in environment variable (not in code)
- Log all decryption operations with user ID and timestamp

---

### ADR-007: Manual Payment Verification (No Auto-Payment)

**Date**: 2024-12-07
**Status**: Accepted
**Context**: VietQR only generates QR codes; does not confirm payment

**Decision**: Require manual verification of payments by landlord

**Rationale**:
- VietQR is just a QR code generator
- Cannot auto-verify payments without bank API integration
- Bank API integration is complex and not in MVP scope
- Manual verification is acceptable for MVP

**Consequences**:
- ✅ Simple implementation for MVP
- ✅ No dependency on third-party payment APIs
- ✅ Landlord maintains control
- ⚠️ Manual work for landlords
- ⚠️ Payment confirmation not instant

**Future Enhancement**:
- R3: Integrate with bank APIs for auto-verification
- Use webhooks or polling to confirm payments

---

### ADR-008: Use Socket.io for Real-time Features

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need real-time chat and notifications

**Decision**: Use Socket.io for WebSocket communication

**Rationale**:
- Mature and stable library
- Automatic fallback to polling if WebSocket unavailable
- Good documentation
- Easy integration with Express
- Room/namespace support for scaling

**Consequences**:
- ✅ Reliable real-time communication
- ✅ Automatic reconnection
- ✅ Works behind firewalls/proxies
- ⚠️ Stateful connections (need sticky sessions for scaling)

**Alternatives Considered**:
- Raw WebSocket: No fallback mechanism
- Server-Sent Events: One-way only
- Polling: Inefficient and not real-time

---

### ADR-009: Use Leaflet + OpenStreetMap (Not Google Maps)

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need map integration for property search

**Decision**: Use Leaflet.js with OpenStreetMap tiles

**Rationale**:
- Open source and free (no API costs)
- No usage limits
- Good for MVP
- Can switch to paid provider later if needed
- Leaflet is framework-agnostic

**Consequences**:
- ✅ Zero cost for maps
- ✅ No usage restrictions
- ✅ Flexible provider switching
- ⚠️ Less features than Google Maps
- ⚠️ May need paid provider for production scale

**Alternatives Considered**:
- Google Maps: Expensive, usage limits
- Mapbox: Paid after free tier
- Azure Maps: Microsoft ecosystem lock-in

---

### ADR-010: One Epic Per Sprint

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need to organize 120 US across 12 sprints

**Decision**: Map one Epic to one Sprint (E01→Sprint 01, etc.)

**Rationale**:
- Clear focus per sprint
- Related features grouped together
- Easier to track progress
- Aligns with business milestones
- Simplifies dependency management

**Consequences**:
- ✅ Clear sprint goals
- ✅ Related features delivered together
- ✅ Easier to demo progress
- ⚠️ Less flexibility to reorder
- ⚠️ May need adjustment based on actual velocity

**Future Adjustments**:
- Can split/merge epics based on velocity
- Can carry over incomplete US to next sprint

---

### ADR-011: Use MySQL 8.4 (Keep Original Architecture)

**Date**: 2024-12-08
**Status**: Accepted
**Context**: 
- Master Plan specified MySQL 8.x as database
- SQL Server 2019 was already installed on development machine
- Need to choose between installing MySQL or switching to SQL Server
- Deadline pressure (27/12/2026 MVP target)

**Decision**: Install MySQL 8.4.13 and follow Master Plan exactly
- Database: MySQL Community Server 8.4.13
- Service: MySQL84 running on port 3306
- Application user: tromate_app
- Database: tromate

**Rationale**:
- Zero deviation from approved Master Plan
- Prisma has excellent MySQL support with more community examples
- Avoid potential issues with SQL Server-specific behaviors
- Production hosting options better known for MySQL
- Vietnamese community more familiar with MySQL

**Consequences**:
- ✅ No architectural deviation
- ✅ Follows Product Owner's original specification
- ✅ More community resources available
- ⚠️ Required 2-3 hours for MySQL installation and configuration
- ✅ SQL Server still available if needed for other purposes

**Alternatives Considered**:
- SQL Server 2019: Rejected to avoid Master Plan deviation
- Hybrid approach: Rejected to keep architecture simple

**Related US**: US-006 (MySQL and Prisma configuration)

---

### ADR-012: Invoice money rules (decimal arithmetic, rounding, totals)

**Date**: 2026-12-10
**Status**: Accepted (Product Owner approval 2026-12-10)
**Context**: US-065 requires "total = sum of lines" and "rounding by rule", but no official rounding rule existed. JavaScript `Number` and MySQL `FLOAT`/`DOUBLE` produced 1-dong errors (about 6% of fractional readings) and `FLOAT` altered amounts above 16,777,216 (`CAST(123456789 AS FLOAT)` reads back as `123456790`).

**Decision**:
- All invoice arithmetic uses `Prisma.Decimal` (decimal.js), never JS `Number`.
- Each line is `quantity x unit price` rounded to a whole VND with `ROUND_HALF_UP` (halves away from zero).
- The invoice total is the exact sum of the rounded lines. It is never clamped; a negative total is rejected when a DRAFT is created.
- Money columns follow `docs/architecture/ERD.md`: `invoices.total_amount`, `paid_amount`, `invoice_items.quantity`, `unit_price`, `amount`, `payments.amount` are `DECIMAL(12,2)` (maximum 9,999,999,999.99; larger values are rejected with `AMOUNT_OUT_OF_RANGE`).
- Quantities use 2 decimals (ERD) and come from the exact decimal difference of the stored indices.
- Decimals are converted to JSON numbers only at the API boundary (whole VND below 2^53).

**Consequences**: Meter readings are still `DOUBLE` and `contract.monthly_rent`, `room.monthly_rent`, `contract.deposit`, `utility_adjustments.amount` are still `DOUBLE`. They hold whole VND exactly but should move to `DECIMAL` in a later hardening step.

**Related US**: US-063, US-064, US-065

---

### ADR-013: HOUSE-unit service fee allocation

**Date**: 2026-12-10
**Status**: Accepted (Product Owner approval 2026-12-10)
**Context**: `ServiceFee.unit = HOUSE` is defined by the ERD only as a fixed fee per house; no document says how it reaches individual invoices.

**Decision**:
- A HOUSE fee is split evenly over the rooms of that house that have a contract with `status = ACTIVE` overlapping the invoice period (open-ended contracts count).
- The split is in whole VND: every room gets `floor(fee / n)`, the remaining dong go one each to the first rooms in natural room-code order (`A2` before `A10`), ties broken by room id.
- A room without an eligible contract in the period receives no share (a warning is shown) and does not change the divisor.
- A fee that is not a whole number of dong is rounded half-up first (warning shown) so the shares add up to the rounded fee.

**Interpretation to confirm**: "ACTIVE in the period" is implemented as `status = ACTIVE` and date overlap. A contract already ended or terminated no longer counts when an old period is recomputed; issued invoices are unaffected because they are snapshots. The allocation depends on the contracts that exist when each invoice is computed, so invoices of one period issued at different times can use different divisors.

**Related US**: US-064

---

### ADR-014: Issued invoices are replaced, never edited; duplicate guard allows VOID

**Date**: 2026-12-10
**Status**: Accepted (Product Owner approval 2026-12-10)
**Context**: `BUSINESS_RULES.md` and the ERD state `UNIQUE (contractId, periodStart, periodEnd)` as the duplicate guard, while US-061 forbids duplicates only among *effective* invoices and US-066/US-067 require correcting an invoice by VOID and re-issuing. A literal unique constraint over every status makes the correction impossible.

**Decision**:
- `ISSUED` invoices are immutable (items and snapshot). Correction = VOID with a mandatory reason, then a new DRAFT linked through `replaces_invoice_id`, created in the same transaction and recomputed from current data. Everything is rolled back if the replacement cannot be built.
- The void records actor, time and an `audit_logs` entry (`INVOICE_VOIDED`, `INVOICE_REPLACED`); public share links of the voided invoice are revoked.
- The database guard is a functional unique index `invoices_one_effective_per_period` over `(contract_id, period_month)` for every status except `VOID`. This replaces the literal constraint in the documents; the documents should be updated to match.
- Paid invoices (`paid_amount > 0` or `PAID`) cannot be voided or replaced.

**Related US**: US-061, US-066, US-067

---

### ADR-015: Per-person water pricing source and conflict rejection

**Date**: 2026-12-10
**Status**: Accepted (Sprint 07 final acceptance)
**Context**: `UtilityRate` (`house_id`, `type = 'WATER'`, `effective_from`, `billing_mode`) from Sprint 03 (US-027) is the sole pricing table in `ERD.md` §4.3 and `BUSINESS_RULES.md` §1, while `UtilityMeter` (`room_id`, `type = 'WATER'`, `billing_mode`) from Sprint 06 (US-052) stores room-level meter/method configuration without a price column. Previously, if the two `billing_mode` values differed, invoice computation logged a warning and auto-selected the house rate's mode.

**Decision**:
- When consistent (room has no active water meter or its active water configuration matches `UtilityRate.billingMode`, and no `WATER` meter reading is recorded in a `PER_PERSON` period), invoice computation uses the effective-dated house `UtilityRate` (`price` and `billingMode`).
- When conflicting (`UtilityRate.billingMode` differs from an active room `UtilityMeter.billingMode`, multiple active water modes exist on the room, or `PER_PERSON` coexists with a recorded `WATER` meter reading in the same `periodMonth`), `computeInvoiceLines` rejects with HTTP `409 WATER_BILLING_CONFLICT` instead of silently choosing between conflicting configurations.

**Related US**: US-027, US-052, US-064

---

## Decision Template

Use this template for new decisions:

```markdown
### ADR-XXX: [Decision Title]

**Date**: YYYY-MM-DD
**Status**: Proposed / Accepted / Deprecated / Superseded
**Context**: [What is the issue we're addressing?]

**Decision**: [What we decided to do]

**Rationale**:
- [Reason 1]
- [Reason 2]

**Consequences**:
- ✅ [Positive consequence]
- ⚠️ [Negative consequence or trade-off]

**Alternatives Considered**:
- [Alternative 1]: [Why rejected]
- [Alternative 2]: [Why rejected]

**Implementation Notes** (optional):
- [How to implement]
- [Specific gotchas]
```

---

## Status Definitions

- **Proposed**: Under discussion, not yet decided
- **Accepted**: Approved and being implemented
- **Deprecated**: No longer recommended (but still in use)
- **Superseded**: Replaced by another decision

---

## References

- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Architecture Rules**: `.claude/rules/architecture.md`
- **Security Rules**: `.claude/rules/security.md`
- **Current Status**: `docs/CURRENT_STATUS.md`


### ADR-016: Admin moderation reuses `Post.moderation_status`; reports never expose the reporter to the author

- **Context:** US-112/113/114 need a hide/restore workflow with an audit trail and author guidance.
- **Decision:** An admin hide sets `moderation_status = REJECTED` (+ `moderation_reason`, `moderated_by/at`); restore sets `APPROVED`. The public feed already requires `PUBLISHED` + `APPROVED`, so no extra visibility rules exist. Author notifications carry only the basic reason and an edit link; the reporter identity is visible to ADMIN only. Every action writes `audit_logs`.
- **Consequences:** `REJECTED` is shared with review-moderation (US-083); the notification text distinguishes the cause.

### ADR-017: ERD drift is documented, not hidden

- **Context:** `ERD.md` is the Sprint-0 design; implementation evolved (Decimal money, split photo tables, Sprint 10–12 tables).
- **Decision:** Keep `ERD.md` as the design reference and publish `ERD_AS_BUILT.md` generated from the live migrated schema, listing the deviations.

### ADR-018: Final QA security decisions

- **Context:** Final QA phát hiện đăng ký tự chọn ADMIN, đổi vai trò không giới hạn, khóa đăng nhập sau khi xét mật khẩu.
- **Decision:** Đăng ký chỉ nhận LANDLORD/TENANT/COLLABORATOR/SEEKER; đổi vai trò chỉ ADMIN; IP bị khóa nhận 429 trước khi xét mật khẩu; `ws` ghim 8.23.2 bằng `overrides`; không nâng major react-router trước khi có kiểm thử hồi quy.
- **Consequences:** Người dùng sai mật khẩu quá giới hạn bị khóa kể cả khi nhập đúng sau đó, đến hết cửa sổ.
### ADR-019: Session revocation, trust proxy and react-router 7

- **Decision:** Xóa một phiên giữ lại bản ghi làm tombstone (`expiresAt` quá khứ) và `authMiddleware` từ chối JWT của phiên đó; mỗi JWT có `jti` duy nhất. `TRUST_PROXY` mặc định tắt (từ chối `true`). Tìm bán kính dùng bounding box bảo thủ trước `ST_Distance_Sphere`. Nâng `react-router-dom` 7.18.7 sau khi hồi quy đầy đủ PASS.
- **Consequences:** Thêm một truy vấn có chỉ mục mỗi request xác thực; cần đặt `TRUST_PROXY` đúng khi triển khai sau proxy.
### ADR-020: Backlog reconciliation Option A (US-120 / US-134) & TrueRent Decimal estimator

- **Context:** `Sprint_Backlog_PropTech_120_US_V4.xlsx` dùng `US-120` cho hồ sơ demo/hiệu năng/bảo mật Sprint 12, trong khi `ProductBacklog.xlsx` dòng 121 gán trùng `US-120` cho story mới *"Người tìm trọ xem chi tiết từng loại xác minh của tin đăng (mới)"*. Đồng thời Phase 1 triển khai bộ tính chi phí minh bạch TrueRent (`US-123`, `US-124`, `US-127`, `US-129`, `US-130`).
- **Decision:** Product Owner phê duyệt **Phương án A**: giữ nguyên `US-001..US-120` theo Sprint Backlog V4, ánh xạ story xác minh dòng 121 `ProductBacklog.xlsx` sang mã **`US-134`** trong `TROMATE_SPRINT_REPORT.xlsx` và `SRS.md` (bảo toàn nguyên vẹn hai file Excel nguồn). Bộ tính TrueRent dùng chung hàm `Prisma.Decimal` (`ROUND_HALF_UP` từng dòng) của Sprint 07 ở chế độ chỉ đọc (`isEstimateOnly: true`), không ghi bảng `invoices`/`payments` và không tiết lộ số hợp đồng đang thuê của khu trọ.
- **Consequences:** Tổng backlog hợp nhất là 134 US rõ ràng, không mất lịch sử 12 Sprint và không lẫn chi phí ước tính với hóa đơn thực tế.

### ADR-021: Unified Multi-Role Account Center & Scope Proposal Boundary (Membership & Service Wallet)

- **Date:** 2026-12-14
- **Status:** Accepted (Account Center Core) / Proposed (Commercial Membership & Service Wallet)
- **Context:** Hệ thống cần một Trung tâm tài khoản thống nhất cho cả 5 vai trò (`LANDLORD`, `TENANT`, `SEEKER`, `COLLABORATOR`, `ADMIN`) và tài khoản đa vai trò (`US-015`), kèm Wizard đăng tin 6 bước, quản lý hồ sơ/phiên đăng nhập (`US-014`, `US-019`), CTV/lead (`US-097..100`), quản trị người dùng & nhật ký audit (`US-020`), hỗ trợ kỹ thuật, cũng như khu vực Hội viên & Ví dịch vụ đăng tin.
- **Decision:**
  1. Mọi quyền chuyển đổi ngữ cảnh đa vai trò (`activeRole`) được xác thực độc lập tại backend (`/api/v1/account/summary?role=...` và middleware phân quyền từng API); truy cập trực tiếp URL trái quyền trả màn hình `403` rõ ràng và API trả `403 FORBIDDEN`.
  2. Các tính năng **ngoài Product Backlog chính thức** gồm **Mua gói Hội viên thương mại (`/account/membership`)** và **Ví dịch vụ đăng tin (`/account/wallet`)** được ghi nhận dưới dạng **Đề xuất thay đổi phạm vi (`PROPOSED / DEMO PROTOTYPE`)**: hiển thị minh bạch Gói Tiêu Chuẩn đang hoạt động thật miễn phí, khóa nút mua gói/nạp rút tiền thật, không tạo giao dịch ví giả và tách biệt tuyệt đối với luồng **Thanh toán tiền thuê nhà VietQR Sprint 08 (`/payments`)**.
- **Consequences:** Giao diện Account Center đồng bộ trên Desktop (`1440px`) và Mobile Drawer (`390px`), không tự ý tăng số US `DONE` ngoài backlog và không phát sinh rủi ro tài chính chưa được Product Owner phê duyệt.
