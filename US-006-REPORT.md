# US-006 — Completion Report

**US ID**: US-006
**Title**: Cấu hình MySQL và Prisma migration để quản lý schema an toàn
**Epic**: E01 — Nền tảng & thiết kế
**Sprint**: Sprint 01
**Story Points**: 3
**Status**: HOÀN THÀNH ✅
**Completed**: 2026-12-08

---

## Summary

Configured MySQL 8.x with least-privilege user `tromate_app`, initialized Prisma ORM, ran the first migration (`20261208063334_init`), and created a minimal seed file using only fake data. Backend health endpoint confirms database connectivity. Frontend successfully calls the endpoint. All acceptance criteria met.

---

## Work Done

### T-006-01: Analysis & Design
- Verified MySQL 8.4.13 running on 127.0.0.1:3306
- Confirmed database `tromate` exists with correct charset (utf8mb4)
- Confirmed user `tromate_app` has least-privilege access
- Reviewed Prisma schema for datasource configuration

### T-006-02: Implementation
- **Created** `server/prisma/seed.ts` — fake data only (US-006 AC requirement)
- **Updated** `server/package.json` — added `prisma:seed` script and Prisma seed config
- **Fixed (security)** `.env.example` — replaced real password `minhtrieu0133` with placeholder `your_password_here`; also fixed SHADOW_DATABASE_URL to point to `tromate_shadow` (was incorrectly pointing to `tromate`)
- **Cleaned up** debug scripts created during testing (not committed)

### T-006-03: Testing
- Backend health endpoint: HTTP 200, `{"status":"ok","database":"connected"}` ✅
- Prisma migrate status: "1 migration found, Database schema is up to date!" ✅
- Tables verified: `_prisma_migrations`, `system_health` ✅
- Seed ran successfully: "Seed completed" ✅
- Frontend (Chrome DevTools): `/api/health` returns 200, UI shows "Backend: ok, Database: connected" ✅
- Responsive layout verified on desktop (1280×800) and mobile (390×844) ✅
- Lint/typecheck/build: all pass ✅
- `.env` not committed (confirmed via .gitignore) ✅

---

## Files Changed

| File | Change |
|------|--------|
| `server/prisma/seed.ts` | Created — fake seed data |
| `server/package.json` | Added prisma:seed script + prisma.seed config |
| `.env.example` | Security fix — replaced real password with placeholder; fixed SHADOW_DATABASE_URL |
| `docs/TEST_EVIDENCE.md` | Added US-006 test evidence (8 test cases) |
| `docs/CURRENT_STATUS.md` | Updated to mark US-006 HOÀN THÀNH |

---

## Acceptance Criteria

| # | Criteria | Status |
|---|----------|--------|
| AC1 | Migration chạy trên DB mới | ✅ PASS — migration `20261208063334_init` applied |
| AC2 | Seed dữ liệu mẫu không chứa dữ liệu thật | ✅ PASS — seed uses only `{ status: 'seeded' }` |

---

## Security Issue Found & Fixed

**Severity**: HIGH
**Finding**: `.env.example` contained real database password `minhtrieu0133` committed to git.
**Fix**: Replaced with placeholder `your_password_here` before commit.
**Impact**: Password was not yet exposed (project is local/private), but would have been a credential leak on first push to any remote.

---

## Also Verified (US-005 Pending Item)

Hot reload was listed as "needs manual testing" in US-005 report:
- ✅ Vite HMR connected (Chrome DevTools console: "connected.")
- ✅ Frontend hot reload working
- ✅ Server watch mode (tsx watch) working

US-005 hot reload AC can now be considered fully verified.

---

## Known Issues / Non-Blocking

1. **React Router future flag warnings** — console warns about `v7_startTransition` and `v7_relativeSplatPath`. Non-blocking; can be fixed when upgrading to React Router v7.
2. **Shadow database** — `tromate_shadow` does not yet exist; must be created for safe `prisma migrate dev` runs. Documented in `.env.example`.

---

## Test Evidence

Full test evidence recorded in `docs/TEST_EVIDENCE.md` (TC-006-01 through TC-006-08).

---

## Next Steps (Sprint 01 — dependency order)

1. **US-010** — CI/CD pipeline (GitHub Actions lint + typecheck + build)
2. **US-004** — Design system (Tailwind tokens, base components)
3. **US-003** — Responsive UI foundation
4. **US-007** — ERD design (database schema planning for all epics)
5. **US-009** — Dev environment config (env validation, logging)
