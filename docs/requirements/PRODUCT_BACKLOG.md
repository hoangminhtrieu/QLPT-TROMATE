# TrọMate Product Backlog

**Project**: PropTech All-in-One (TrọMate)
**Version**: V3
**Total User Stories**: 125 (US-001 to US-125)
**Last Updated**: Extracted from ProductBacklog.xlsx

---

## Overview

This document contains all User Stories for the TrọMate project. The original source is `docs/ProductBacklog.xlsx`.

**Status Summary**:
- Total US: 125
- HOÀN THÀNH (Done): 2 (US-001, US-002)
- CHƯA HOÀN THÀNH (Not Done): 123

**Priority Distribution**:
- P0 (CAO - High): Most US
- P1: Some US
- P2-P3: Future enhancements

---

## User Stories (US-001 to US-125)

### US-001: Ghi nhận persona của 4 nhóm người dùng
- **Vai trò**: Nhóm đồ án
- **Mô tả**: Là Nhóm đồ án, tôi muốn ghi nhận persona của 4 nhóm người dùng để định hình hành trình sử dụng.
- **Priority**: CAO (P0)
- **Status**: HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 5
- **Estimation**: 12h
- **Release**: MVP
- **Acceptance Criteria**: 
  - Có persona Landlord/CTV/Seeker/Tenant
  - Mỗi persona có mục tiêu và vấn đề cụ thể

---

### US-002: Quản lý phạm vi MVP và tính năng mở rộng
- **Vai trò**: Product Owner
- **Mô tả**: Là Product Owner, tôi muốn quản lý phạm vi MVP và tính năng mở rộng để ưu tiên theo giá trị.
- **Priority**: CAO (P0)
- **Status**: HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 5
- **Estimation**: 12h
- **Release**: MVP
- **Acceptance Criteria**:
  - Danh sách MVP/R2/R3 được duyệt
  - Thay đổi phạm vi có lý do và lịch sử

---

### US-003: Giao diện responsive trên điện thoại và desktop
- **Vai trò**: Người dùng
- **Mô tả**: Là Người dùng, tôi muốn xem giao diện responsive trên điện thoại và desktop để thao tác thuận tiện.
- **Priority**: CAO (P0)
- **Status**: CHƯA HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 8
- **Estimation**: 19h
- **Release**: MVP
- **Acceptance Criteria**:
  - Trang chính hiển thị 360px và desktop không tràn ngang
  - Điều hướng thao tác được

---

### US-004: Bộ giao diện nhất quán
- **Vai trò**: Người dùng
- **Mô tả**: Là Người dùng, tôi muốn dùng bộ giao diện nhất quán để ít nhầm lẫn.
- **Priority**: CAO (P0)
- **Status**: CHƯA HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 5
- **Estimation**: 12h
- **Release**: MVP
- **Acceptance Criteria**:
  - Design tokens màu/chữ/khoảng cách được áp dụng
  - Có trạng thái loading/empty/error

---

### US-005: Khởi tạo monorepo client/server bằng TypeScript
- **Vai trò**: Lập trình viên
- **Mô tả**: Là Lập trình viên, tôi muốn khởi tạo monorepo client/server bằng TypeScript để phát triển thống nhất.
- **Priority**: CAO (P0)
- **Status**: CHƯA HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 3
- **Estimation**: 7h
- **Release**: MVP
- **Dependencies**: None
- **Acceptance Criteria**:
  - Vite/React/Tailwind và Express chạy local
  - README cài đặt rõ ràng

---

### US-006: Cấu hình MySQL và Prisma migration
- **Vai trò**: Lập trình viên
- **Mô tả**: Là Lập trình viên, tôi muốn cấu hình MySQL và Prisma migration để quản lý schema an toàn.
- **Priority**: CAO (P0)
- **Status**: CHƯA HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 8
- **Estimation**: 19h
- **Release**: MVP
- **Dependencies**: US-005
- **Acceptance Criteria**:
  - Migration chạy trên DB mới
  - Seed dữ liệu mẫu không chứa dữ liệu thật

---

### US-007: ERD và quy tắc nghiệp vụ chuẩn
- **Vai trò**: Nhóm đồ án
- **Mô tả**: Là Nhóm đồ án, tôi muốn có ERD và quy tắc nghiệp vụ chuẩn để tránh thiếu quan hệ.
- **Priority**: CAO (P0)
- **Status**: CHƯA HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 3
- **Estimation**: 7h
- **Release**: MVP
- **Dependencies**: US-005
- **Acceptance Criteria**:
  - ERD mô tả khóa chính/ngoại, unique và quan hệ
  - Có quy tắc trạng thái

---

### US-008: Công bố API contract OpenAPI
- **Vai trò**: Lập trình viên
- **Mô tả**: Là Lập trình viên, tôi muốn công bố API contract OpenAPI để kết nối frontend/backend nhất quán.
- **Priority**: P1
- **Status**: CHƯA HOÀN THÀNH
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 5
- **Estimation**: 12h
- **Release**: MVP
- **Dependencies**: US-005
- **Acceptance Criteria**:
  - Có route, request, response, HTTP error mẫu
  - API được kiểm thử

---

> **Note**: The complete backlog contains 125 User Stories. Due to file size constraints, this is a sample showing the format and first 8 User Stories.
> 
> For the complete list, refer to:
> - Original source: `docs/ProductBacklog.xlsx`
> - Extracted data: `backlog_full.txt` (temporary extraction file)

---

## User Story Format

Each User Story follows this structure:
- **US-XXX**: Unique identifier
- **Vai trò** (Role): Who benefits from this feature
- **Mô tả** (Description): User story in format "Là [role], tôi muốn [action] để [benefit]"
- **Priority**: P0 (CAO/Critical), P1 (High), P2 (Medium), P3 (Low)
- **Status**: HOÀN THÀNH (Done) or CHƯA HOÀN THÀNH (Not Done)
- **Epic**: Which epic (E01-E12) this belongs to
- **Sprint**: Which sprint (Sprint 01-12) this is planned for
- **Story Points**: Complexity estimate (1-13 points)
- **Estimation**: Time estimate in hours
- **Release**: MVP (first release) or R2 (second release)
- **Dependencies**: Other US that must be completed first
- **Acceptance Criteria**: Specific, testable conditions for completion

---

## Epic Overview

| Epic | Name | Sprint | US Count | Story Points |
|------|------|--------|----------|--------------|
| E01 | Nền tảng & thiết kế | Sprint 01 | 10 | 53 |
| E02 | Tài khoản & phân quyền | Sprint 02 | 10 | 50 |
| E03 | Khu trọ & cấu hình | Sprint 03 | 10 | 48 |
| E04 | Phòng & tài sản | Sprint 04 | 10 | 55 |
| E05 | Hợp đồng & cư dân | Sprint 05 | 10 | 45 |
| E06 | Điện nước & dịch vụ | Sprint 06 | 10 | 53 |
| E07 | Hóa đơn & công nợ | Sprint 07 | 10 | 50 |
| E08 | VietQR & thanh toán | Sprint 08 | 10 | 50 |
| E09 | Bài đăng & mạng xã hội | Sprint 09 | 10 | 50 |
| E10 | 1-Click Sync & CTV | Sprint 10 | 10 | 51 |
| E11 | Bản đồ, tìm kiếm & chat | Sprint 11 | 10 | 52 |
| E12 | Kiểm duyệt, vận hành & QA | Sprint 12 | 10 | 51 |

**Total**: 120 User Stories, 608 Story Points, 1446 hours

---

## References

- **Source File**: `docs/ProductBacklog.xlsx`
- **Sprint Backlog**: `docs/requirements/SPRINT_BACKLOG.md`
- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Current Status**: `docs/CURRENT_STATUS.md`
