# TrọMate Sprint Backlog

**Project**: PropTech All-in-One (TrọMate)
**Version**: V4
**Total Sprints**: 12 (24 weeks)
**Total User Stories**: 120
**Total Tasks**: 360 (3 tasks per US)
**Last Updated**: Extracted from Sprint_Backlog_PropTech_120_US_V4.xlsx

---

## Overview

This document maps the 120 User Stories across 12 Sprints, with detailed task breakdown. The original source is `docs/Sprint_Backlog_PropTech_120_US_V4.xlsx`.

**Project Scope**:
- **Total Story Points**: 608
- **Total Hours (US)**: 1,446 hours
- **Total Hours (Tasks)**: 1,446 hours (distributed across 360 tasks)
- **MVP**: Sprint 01-10 (100 US)
- **R2**: Sprint 11-12 (20 US)

**Important Note**: This is a 24-week (6-month) plan. A 10-week demo timeline would require significant scope reduction.

---

## Sprint Overview

| Sprint | Weeks | Epic | Focus Area | US | Points | Hours |
|--------|-------|------|------------|----|----|-------|
| Sprint 01 | 1-2 | E01 | Nền tảng & thiết kế | 10 | 53 | 126 |
| Sprint 02 | 3-4 | E02 | Tài khoản & phân quyền | 10 | 50 | 119 |
| Sprint 03 | 5-6 | E03 | Khu trọ & cấu hình | 10 | 48 | 114 |
| Sprint 04 | 7-8 | E04 | Phòng & tài sản | 10 | 55 | 131 |
| Sprint 05 | 9-10 | E05 | Hợp đồng & cư dân | 10 | 45 | 107 |
| Sprint 06 | 11-12 | E06 | Điện nước & dịch vụ | 10 | 53 | 126 |
| Sprint 07 | 13-14 | E07 | Hóa đơn & công nợ | 10 | 50 | 119 |
| Sprint 08 | 15-16 | E08 | VietQR & thanh toán | 10 | 50 | 119 |
| Sprint 09 | 17-18 | E09 | Bài đăng & mạng xã hội | 10 | 50 | 119 |
| Sprint 10 | 19-20 | E10 | 1-Click Sync & CTV | 10 | 51 | 121 |
| Sprint 11 | 21-22 | E11 | Bản đồ, tìm kiếm & chat | 10 | 52 | 124 |
| Sprint 12 | 23-24 | E12 | Kiểm duyệt, vận hành & QA | 10 | 51 | 121 |

---

## Sprint 01: Nền tảng & Thiết kế (E01)

**Duration**: Week 1-2
**Epic**: E01 — Nền tảng & thiết kế
**Sprint Goal**: Persona, UI base, monorepo, MySQL/Prisma, ERD, OpenAPI và CI chạy được

### User Stories

| US ID | Description | Priority | Points | Hours | Dependencies |
|-------|-------------|----------|--------|-------|--------------|
| US-001 | Ghi nhận persona của 4 nhóm người dùng | P0 | 5 | 12 | - |
| US-002 | Quản lý phạm vi MVP và tính năng mở rộng | P0 | 5 | 12 | - |
| US-003 | Giao diện responsive trên điện thoại và desktop | P0 | 8 | 19 | - |
| US-004 | Bộ giao diện nhất quán | P1 | 5 | 12 | - |
| US-005 | Khởi tạo monorepo client/server bằng TypeScript | P0 | 3 | 7 | - |
| US-006 | Cấu hình MySQL và Prisma migration | P0 | 8 | 19 | US-005 |
| US-007 | ERD và quy tắc nghiệp vụ chuẩn | P0 | 3 | 7 | US-005 |
| US-008 | Công bố API contract OpenAPI | P1 | 5 | 12 | US-005 |
| US-009 | Môi trường dev/test tách biệt | P1 | 8 | 19 | US-005 |
| US-010 | Tự động kiểm tra lint/typecheck/build trong CI | P1 | 3 | 7 | US-005 |

**Total**: 10 US, 53 Story Points, 126 Hours

---

## Sprint 02: Tài khoản & Phân quyền (E02)

**Duration**: Week 3-4
**Epic**: E02 — Tài khoản & phân quyền
**Sprint Goal**: Đăng ký/đăng nhập, đa vai trò, phân quyền owner/CTV, chống brute force

### User Stories

| US ID | Description | Priority | Points | Hours | Dependencies |
|-------|-------------|----------|--------|-------|--------------|
| US-011 | Tạo tài khoản bằng email và mật khẩu | P0 | 5 | 12 | US-005 |
| US-012 | Đăng nhập và đăng xuất an toàn | P0 | 8 | 19 | US-006 |
| US-013 | Khôi phục mật khẩu qua liên kết có hạn | P0 | 5 | 12 | US-006 |
| US-014 | Chỉnh sửa hồ sơ và ảnh đại diện | P0 | 3 | 7 | US-006 |
| US-015 | Gán một tài khoản nhiều vai trò | P0 | 3 | 7 | US-006 |
| US-016 | Chỉ xem và sửa tài sản mình sở hữu | P0 | 5 | 12 | US-006 |
| US-017 | CTV chỉ xem nguồn phòng được cấp phép | P0 | 5 | 12 | US-006 |
| US-018 | Bảo vệ khỏi đăng nhập thử liên tục | P0 | 8 | 19 | US-006 |
| US-019 | Quản lý các phiên đăng nhập | P1 | 5 | 12 | US-006 |
| US-020 | Xem nhật ký thay đổi quyền nhạy cảm | P1 | 3 | 7 | US-006 |

**Total**: 10 US, 50 Story Points, 119 Hours

---

## Sprint 03: Khu trọ & Cấu hình (E03)

**Duration**: Week 5-6
**Epic**: E03 — Khu trọ & cấu hình
**Sprint Goal**: CRUD khu trọ, cấu hình giá dịch vụ và dashboard theo khu trọ

### User Stories

| US ID | Description | Priority | Points | Hours | Dependencies |
|-------|-------------|----------|--------|-------|--------------|
| US-021 | Thêm khu trọ với tên, địa chỉ, tọa độ | P0 | 3 | 7 | US-017 |
| US-022 | Sửa thông tin khu trọ | P0 | 5 | 12 | US-016 |
| US-023 | Ngưng hoạt động khu trọ | P0 | 5 | 12 | US-016 |
| US-024 | Xem danh sách và lọc khu trọ | P0 | 8 | 19 | US-016 |
| US-025 | Đặt thông tin tài khoản ngân hàng theo khu trọ | P0 | 3 | 7 | US-016 |
| US-026 | Cài giá điện theo ngày hiệu lực | P0 | 5 | 12 | US-016 |
| US-027 | Cài giá nước theo ngày hiệu lực | P0 | 8 | 19 | US-016 |
| US-028 | Cấu hình các phí dịch vụ | P0 | 3 | 7 | US-016 |
| US-029 | Phân quyền nhân sự quản lý một khu trọ | P1 | 5 | 12 | US-016 |
| US-030 | Xem tổng quan số phòng và tình trạng khu trọ | P1 | 3 | 7 | US-016 |

**Total**: 10 US, 48 Story Points, 114 Hours

---

## Task Breakdown Structure

Each User Story has exactly **3 tasks**:

### Task Types
1. **T-XXX-01**: Phân tích & Thiết kế (Analysis & Design) — ~20% of US hours
2. **T-XXX-02**: Lập trình & Tích hợp (Implementation) — ~55% of US hours
3. **T-XXX-03**: Kiểm thử & Nghiệm thu (Testing & Acceptance) — ~25% of US hours

### Example: US-005 Task Breakdown

**US-005**: Khởi tạo monorepo client/server bằng TypeScript (7 hours total)

- **T-005-01**: Phân tích & Thiết kế (1h)
  - Xác định dữ liệu, luồng thao tác, quyền truy cập và trường hợp biên
  - Thiết kế/đặc tả được review

- **T-005-02**: Lập trình & Tích hợp (4h)
  - Triển khai monorepo với Vite/React/Tailwind và Express
  - Có kết quả chạy được; code được review

- **T-005-03**: Kiểm thử & Nghiệm thu (2h)
  - Test setup, build process, và README instructions
  - Đạt Acceptance Criteria, có minh chứng test

---

## Sprint 04-12: Remaining Sprints

For detailed breakdown of Sprints 04-12, refer to:
- **Sprint 04 (E04)**: Phòng & tài sản — CRUD phòng, ảnh, tiện ích, sơ đồ phòng (US-031 to US-040)
- **Sprint 05 (E05)**: Hợp đồng & cư dân — Vòng đời hợp đồng, quản lý cư dân (US-041 to US-050)
- **Sprint 06 (E06)**: Điện nước & dịch vụ — Đồng hồ, chỉ số, lịch sử (US-051 to US-060)
- **Sprint 07 (E07)**: Hóa đơn & công nợ — Tạo hóa đơn, tính toán, snapshot (US-061 to US-070)
- **Sprint 08 (E08)**: VietQR & thanh toán — QR code, xác minh thanh toán (US-071 to US-080)
- **Sprint 09 (E09)**: Bài đăng & mạng xã hội — Newsfeed, FOR_RENT/ROOMMATE (US-081 to US-090)
- **Sprint 10 (E10)**: 1-Click Sync & CTV — Đồng bộ phòng, quan hệ CTV (US-091 to US-100)
- **Sprint 11 (E11)**: Bản đồ, tìm kiếm & chat — Map integration, realtime chat (US-101 to US-110)
- **Sprint 12 (E12)**: Kiểm duyệt, vận hành & QA — Moderation, maintenance, QA (US-111 to US-120)

**Complete task details** (360 tasks) are available in the original Excel file: `docs/Sprint_Backlog_PropTech_120_US_V4.xlsx`

---

## Conventions & Definition of Done

### Source of Truth
- **Product Backlog V3** (ProductBacklog.xlsx) — 120 US, verbatim stories, AC, priorities, points, hours, release, dependencies

### User Story IDs
- **US-001 to US-120** — Each US appears once in "US theo Sprint" sheet, with 3 tasks in "Sprint Tasks"

### Sprint Structure
- **Sprint 01-12**, each 2 weeks
- **Epic E01-E12** mapped to Sprint 01-12 respectively
- Can be adjusted during refinement

### MVP/R2 Split
- **MVP**: E01-E10 (100 US)
- **R2**: E11-E12 (20 US)
- Not all MVP guaranteed complete in 10 weeks

### Estimation
- **Task hours = US hours** from source, split ~20%/55%/25%
- Assumed distribution, refine by complexity
- 1,446 hours does not include management buffer

### Story Points
- Taken verbatim from Product Backlog
- Do not sum task-level story points (would triple count)

### Dependencies
- **Preserved from source** — Check before pulling into sprint
- Do not silently change dependencies

### Status Values
- CHƯA BẮT ĐẦU / ĐANG LÀM / BLOCKED / CHỜ REVIEW / HOÀN THÀNH
- Update independently at task level
- Mark US HOÀN THÀNH only when all tasks and AC complete

### Definition of Ready (DoR)
- US has clear role, benefit, and AC
- Dependencies and estimates present
- Team understands scope

### Definition of Done (DoD)
- Code/design reviewed
- Pass lint/typecheck/build
- Unit/integration tests appropriate
- Acceptance Criteria met
- Authorization/validation/error/UX checked
- Demo evidence available
- **If blocker/critical bugs exist, not Done**

### Business Rules
- **VietQR supports transfers only** — Does not auto-confirm payment
- **CCCD is private** — Backend checks permissions, audit, retention policy
- **10-week timeline** — Can demo core in 5 sprints, but not full ERP+Marketplace end-to-end without scope cut

### Sprint 12 Note
- **E12 includes QA and backup** — QA should be continuous across all sprints
- Task-level testing does not replace dedicated E12 test automation

---

## References

- **Source File**: `docs/Sprint_Backlog_PropTech_120_US_V4.xlsx`
- **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`
- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Current Status**: `docs/CURRENT_STATUS.md`
