# TrọMate Master Plan

**Project**: PropTech All-in-One (TrọMate)
**Version**: V2
**Document**: Master Plan — Kế hoạch 10 Điểm
**Last Updated**: Extracted from Ke_Hoach_PropTech_All_in_One_10_Diem_V2.docx

---

## Executive Summary

TrọMate is a comprehensive PropTech platform that combines:
1. **Property Management System (ERP)** for landlords
2. **Marketplace & Social Network** for renters and seekers

**Target Users**:
- **Landlords (Chủ trọ)**: Manage multiple properties, rooms, contracts, invoices
- **Collaborators (CTV)**: Market properties for landlords
- **Tenants (Khách thuê)**: View contracts, invoices, make payments
- **Seekers (Người tìm trọ)**: Search for rooms, connect with landlords

---

## Project Vision

Create an all-in-one platform that:
- Simplifies property management for landlords
- Provides transparency for tenants (invoices, utilities)
- Facilitates property discovery for seekers
- Enables collaboration between landlords and marketers

---

## Architecture Principles

### Technology Stack (Mandatory)

**Frontend**:
- React 18+ with Vite
- TypeScript (strict mode)
- Tailwind CSS
- React Router v6+

**Backend**:
- Node.js 18+ LTS
- Express.js with TypeScript
- Prisma ORM
- MySQL 8.x

**Real-time**:
- Socket.io for chat and notifications

**Maps**:
- Leaflet + OpenStreetMap
- Photon geocoding

**Testing**:
- Unit tests (Jest/Vitest)
- Integration tests
- E2E tests (Playwright/Cypress)
- Security tests

### Architecture Style

**Modular Monolith**:
- Single deployable application
- Modular structure by domain
- Monorepo organization (client/server/packages/shared)
- **NOT microservices** (without explicit approval)

### Database Strategy

- **MySQL 8.x** as primary database
- **Prisma** for schema management and queries
- **Migrations** for all schema changes
- **No direct SQL** (use Prisma)

---

## Core Modules

### 1. Authentication & Authorization (E02)

**Features**:
- Email/password registration
- Secure login (JWT + httpOnly cookies)
- Password reset
- Multi-role support (one user can be both landlord and tenant)
- Role-based access control (RBAC)

**Security Requirements**:
- Password hashing (bcrypt, cost ≥ 10)
- Rate limiting on auth endpoints
- Brute force protection
- Session management
- Audit logging for permission changes

---

### 2. Property Management (E03, E04)

**House Management (E03)**:
- Create/edit/delete properties
- Configure utility rates (electricity, water)
- Set service fees
- Bank account for VietQR
- Property dashboard (occupancy, revenue)

**Room Management (E04)**:
- Create/edit rooms with photos
- Track amenities and assets
- Room status (AVAILABLE, OCCUPIED, MAINTENANCE)
- Visual room map
- Hide/unhide rooms from listings

---

### 3. Contract & Tenant Management (E05)

**Features**:
- Create draft contracts
- Add multiple tenants per contract
- Activate contracts (atomic with room status update)
- Contract renewal
- Contract termination
- Deposit tracking (deposit and refund)
- Document storage (ID cards, with access control)

**Business Rules**:
- **No overlapping ACTIVE contracts** for the same room
- Contract activation must be atomic with room status update
- Sensitive documents (CCCD) must be encrypted and access-logged

---

### 4. Utilities & Meters (E06)

**Features**:
- Create electricity meters per room
- Create water meters (or per-person calculation)
- Record meter readings per period
- Handle meter resets/replacements
- View reading history
- Anomaly detection (unusual consumption)

**Business Rules**:
- Current reading ≥ previous reading (unless documented reset)
- One active meter per type per room
- Price calculated from effective rate at reading date

---

### 5. Invoicing & Billing (E07)

**Features**:
- Create draft invoices per contract/period
- Calculate rent from contract snapshot
- Calculate electricity/water from readings
- Add adjustments (surcharges, discounts)
- Preview before issuing
- Issue immutable invoices
- Void incorrect invoices (with audit trail)

**Business Rules**:
- **Invoice immutability**: Once ISSUED, line items cannot be modified
- Use contract snapshot (not current contract values)
- Status flow: DRAFT → ISSUED → PAID (or ISSUED → VOID)
- No duplicate invoices for same contract+period

---

### 6. Payment & VietQR (E08)

**Features**:
- Generate VietQR codes with correct beneficiary info
- Copy payment amount and reference
- Tenant notifies of payment
- Landlord verifies and confirms payment
- Partial payment support
- Payment reconciliation

**Business Rules**:
- **VietQR is for transfer convenience only** — does NOT auto-confirm payment
- Landlord must manually verify bank transaction
- Never auto-mark PAID based on client action alone

---

### 7. Marketplace & Social (E09)

**Features**:
- Create posts (FOR_RENT, ROOMMATE, REVIEW)
- Edit/hide/close posts
- Newsfeed with pagination
- Filter by price, location, amenities
- Like and save posts
- Comments and replies

**Post Types**:
- **FOR_RENT**: Landlord advertises available room
- **ROOMMATE**: Tenant seeks roommate
- **REVIEW**: User shares experience

---

### 8. 1-Click Sync & Collaborator (E10)

**Features**:
- Landlord publishes room listing with one click (from vacant room)
- Auto-sync room status with listing status
- Invite collaborators per property
- Collaborators create posts with referral tracking
- Landlord views referral history

**Business Rules**:
- **Collaborator access restrictions**: Can see room inventory, CANNOT see contracts, invoices, tenant PII
- Occupied rooms cannot be marketed
- Auto-close listing when room becomes occupied

---

### 9. Map & Search (E11 — R2)

**Features**:
- Split-view map + list
- Price pins on map
- Radius search around a point
- Address autocomplete (Photon)
- Combined filters (price + radius + amenities)
- Fuzzy location display (privacy protection)

---

### 10. Chat & Messaging (E11 — R2)

**Features**:
- Real-time messaging (Socket.io)
- Start conversation from post
- Inbox with read status
- Report/block spam users

---

### 11. Moderation & Maintenance (E12 — R2)

**Features**:
- Report inappropriate posts
- Admin moderation queue
- Hide/restore posts
- Notify post authors
- Tenant submits maintenance requests
- Landlord tracks request status

---

### 12. QA, Testing & Operations (E12 — R2)

**Requirements**:
- Unit tests for business logic (invoice calculations, etc.)
- Integration tests for critical flows
- E2E tests for P0 scenarios
- Database backup and restore
- Demo data set
- Performance benchmarks
- Security audit

---

## Critical Business Rules

These rules MUST be enforced at all times:

1. **No overlapping ACTIVE contracts** for the same room at the same time
2. **Invoice immutability**: Once ISSUED, cannot silently modify amounts
3. **VietQR ≠ payment confirmation**: Manual verification required
4. **Collaborator privacy**: No access to contracts, invoices, tenant PII
5. **CCCD protection**: Encrypted storage, access logging, controlled access
6. **Meter reading integrity**: Current ≥ previous (unless documented reset)
7. **Contract-room atomicity**: Activate contract + update room status must be transactional
8. **No public CCCD**: Never expose in API responses or public URLs

---

## Security Requirements

### Authentication
- Bcrypt password hashing (cost ≥ 10)
- JWT in httpOnly cookies
- Rate limiting (5 login attempts / 15 minutes)
- Session timeout (7 days configurable)

### Authorization
- Check ownership on every protected resource
- Role-based access control
- Collaborator restrictions enforced
- Audit log for sensitive operations

### Data Protection
- HTTPS only in production
- Encrypt CCCD and sensitive documents
- Mask PII in logs
- Never expose password hashes
- Input validation on all endpoints

### API Security
- CORS properly configured
- Security headers (Helmet.js)
- Request size limits
- Rate limiting
- Error messages don't leak info

---

## Performance Requirements

- API response time: < 500ms (p95)
- Initial page load: < 3 seconds
- Database queries: Indexed, no N+1 patterns
- Image optimization: Compressed and lazy-loaded
- Code splitting: Lazy-load routes

---

## Testing Requirements

- **Unit test coverage**: > 70% for business logic
- **Integration tests**: All critical API endpoints
- **E2E tests**: Authentication, contract creation, invoice generation, payment flow
- **Security tests**: Authorization bypass, injection attacks
- **Performance tests**: Load testing for critical endpoints

---

## MVP Scope (Sprint 01-10)

**100 User Stories** covering:
- Foundation & setup (E01)
- Authentication & authorization (E02)
- Property & room management (E03, E04)
- Contracts & tenants (E05)
- Utilities & meters (E06)
- Invoices & billing (E07)
- Payments & VietQR (E08)
- Marketplace & social (E09)
- 1-Click sync & collaborators (E10)

---

## R2 Scope (Sprint 11-12)

**20 User Stories** covering:
- Map integration & search (E11)
- Real-time chat (E11)
- Moderation system (E12)
- Maintenance requests (E12)
- QA, testing, backup, demo (E12)

---

## Project Timeline

**Full Plan**: 12 Sprints × 2 weeks = 24 weeks (6 months)

**10-Week Demo Timeline**:
- Requires significant scope reduction
- Focus on core ERP features (E01-E07)
- Defer marketplace and advanced features
- **Not feasible** to complete all 100 MVP US in 10 weeks

**Realistic 10-Week Subset**:
- Sprint 01-05 (50 US): Foundation + ERP core
- Partial Sprint 06-07: Invoicing essentials
- **Not included**: Marketplace, maps, chat, full QA

---

## Development Principles

1. **Source of truth**: Product Backlog → Sprint Backlog → Code
2. **No scope creep**: Only implement features in approved US
3. **Definition of Done**: Code + tests + evidence + no critical bugs
4. **Security first**: Authorization and validation are mandatory
5. **Quality over speed**: Correctness over cleverness
6. **Test before DONE**: No US marked DONE without test evidence
7. **Review before merge**: Code review for all changes
8. **Migrate safely**: All schema changes via Prisma migrations
9. **Fail safely**: Proper error handling, no stack trace exposure
10. **Document decisions**: ADR in DECISIONS.md for significant choices

---

## Success Criteria

**Technical Success**:
- All MVP US implemented and tested
- No P0/P1 security vulnerabilities
- Build passes (lint, type check, tests)
- Performance targets met
- Database migrations clean

**Business Success**:
- Landlords can manage properties end-to-end
- Tenants can view invoices and payment info
- Seekers can find and contact landlords
- System handles realistic data volumes
- Demo is impressive and stable

---

## Risks & Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| Scope too large for timeline | High | Prioritize ruthlessly, defer R2 features |
| Security vulnerabilities | Critical | Security review for every US, penetration testing |
| Database design issues | High | Complete ERD early, review before migration |
| Performance issues | Medium | Index properly, test with realistic data |
| Integration complexity | Medium | API contracts first, test integrations early |
| Team skill gaps | Medium | Pair programming, code reviews, documentation |

---

## References

- **Original Document**: `docs/Ke_Hoach_PropTech_All_in_One_10_Diem_V2.docx`
- **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`
- **Sprint Backlog**: `docs/requirements/SPRINT_BACKLOG.md`
- **Architecture Rules**: `.claude/rules/architecture.md`
- **Security Rules**: `.claude/rules/security.md`
- **Database Rules**: `.claude/rules/database.md`
