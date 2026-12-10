# TrọMate — Current Status

**Project**: PropTech All-in-One (TrọMate)
**Last Updated**: 2026-12-10 (Sprint 07 hoàn thiện sau kiểm toán: 10/10 US PASS)
**Current Sprint**: Sprint 07 (Hóa đơn & công nợ) — HOÀN THÀNH ✅ sau kiểm toán; chưa bắt đầu Sprint 08

---

## Premium UI Checkpoint

- **Checkpoint 1 — PASS (2026-12-10).** Nghiệm thu trang chủ, menu, biểu mẫu tiêu chí và các liên kết trên Chrome desktop và mobile. Mốc giao diện ban đầu là `594cf4c`. [Test Evidence](TEST_EVIDENCE.md#premium-ui--checkpoint-1-trang-chủ).
- **Checkpoint 2 — PASS giao diện (2026-12-10).** Trang `/tim-phong` nhận từ khóa, khu vực, giá, diện tích và loại phòng. URL lưu các tiêu chí đã áp dụng. Tin đăng công khai đang phát triển, phụ thuộc US-086 của Sprint 09 và chức năng tìm kiếm Sprint 11. [Test Evidence](TEST_EVIDENCE.md#premium-ui--checkpoint-2-trang-tìm-phòng).

## Project Overview

**Status**: Sprint 07 hoàn thành 10/10 US sau kiểm toán và hoàn thiện. Sprint 04 còn hai tiêu chí phụ thuộc Marketplace công khai.
**Total User Stories**: 125 (US-001 to US-125)
**Completed**: 68 US + Frontend
**In Progress**: 0 US
**Blocked**: 2 US
**Not Started**: 55 US

**Progress**: 54.4% (68/125 US)

---

## Sprint Status

### Sprint 07 — Hóa đơn & công nợ (kiểm toán và hoàn thiện 2026-12-10)

- **PASS (10/10):** US-061–070. Bằng chứng: 24 + 19 + 15 + 6 test hóa đơn/tiền (HTTP, MySQL, đồng thời), trình duyệt 30/31 bước (bước còn lại là hai phản hồi 404 có chủ đích của link đã thu hồi). [Test Evidence](TEST_EVIDENCE.md#hoàn-thiện-sprint-07-sau-kiểm-toán).
- **US-064:** phí `HOUSE` chia đều theo phòng có hợp đồng ACTIVE trong kỳ, dư phân bổ theo mã phòng tự nhiên; phí chỉ tính trong thời hạn cấu hình. **US-065:** tiền tính bằng Decimal, làm tròn nửa lên từng dòng, tổng bằng tổng dòng. **US-066:** hóa đơn ISSUED bất biến; sửa sai bằng VOID có lý do rồi lập hóa đơn thay thế có liên kết, cùng một giao dịch.
- **Quyết định nghiệp vụ đã duyệt:** ADR-012, ADR-013, ADR-014 trong [DECISIONS.md](DECISIONS.md). Hai điểm lệch so với tài liệu cũ: (1) ràng buộc UNIQUE theo kỳ nay bỏ qua hóa đơn VOID (nếu không thì không thể thay thế hóa đơn); (2) tài liệu chưa có quy tắc làm tròn và phân bổ phí `HOUSE` nên đã bổ sung.
- **Dữ liệu tiền:** `invoices`, `invoice_items`, `payments` đã chuyển sang `DECIMAL(12,2)` (sao lưu đã kiểm chứng, preflight sạch, đối chiếu từng dòng). Chi tiết: [MIGRATION_PLAN_MONEY_DECIMAL.md](MIGRATION_PLAN_MONEY_DECIMAL.md). Còn `DOUBLE`: `contract.monthly_rent`, `contract.deposit`, `room.monthly_rent`, `utility_adjustments.amount`, chỉ số công tơ.
- **Còn mở:** quy tắc nước `PER_PERSON` có hai nguồn (đơn giá khu trọ và đồng hồ); hóa đơn dùng đơn giá khu trọ và hiện cảnh báo khi mâu thuẫn. Giao diện Sprint 06 `/utilities` đã sửa endpoint nhưng chưa kiểm thử trình duyệt đầy đủ.
- **Mâu thuẫn trạng thái cần xác nhận:** Sprint Report ghi US-014–020 (Sprint 02) là NOT STARTED trong khi tài liệu này báo hoàn thành; đã đánh dấu NEEDS REVIEW trong Excel, chưa đối chiếu bằng chứng.
- **Môi trường test:** DB riêng `127.0.0.1:3307` (xem [TEST_DATABASE.md](TEST_DATABASE.md)); Vitest từ chối chạy trên DB không kết thúc bằng `_test`/`_ci`. Toàn bộ bộ test server 254/254 trên DB sạch.

### Sprint 06 — Điện nước & dịch vụ

- **PASS:** US-051–060 (10/10 US). Chủ trọ tạo đồng hồ điện/nước (`METERED`/`PER_PERSON`, chống xung đột chế độ nước cùng kỳ), ghi chỉ số theo kỳ (tự động nạp chỉ số kỳ trước, chặn trùng kỳ, reset có lý do & bằng chứng, cảnh báo tăng bất thường theo ngưỡng tùy chỉnh), xem lịch sử phòng (owner & CTV được cấp phép), thêm phụ phí/giảm trừ theo kỳ. Khách thuê xem minh bạch chỉ số cũ/mới, công thức và đơn giá của phòng mình. [Test Evidence](TEST_EVIDENCE.md#sprint-06--điện-nước-và-dịch-vụ).

### Sprint 05 — Hợp đồng & cư dân

- **PASS:** US-041–050 (10/10 US). Chủ trọ lập nháp, thêm người ở cùng, kích hoạt, gia hạn, kết thúc và bàn giao, ghi chứng từ cọc, lưu giấy tờ định danh riêng tư (US-048), xử lý yêu cầu xóa hồ sơ (US-049), nhận cảnh báo hết hạn. Khách thuê xem hợp đồng mình tham gia và gửi yêu cầu xóa hồ sơ. [Test Evidence](TEST_EVIDENCE.md#sprint-05--hợp-đồng-và-cư-dân).

### Sprint 04 — Phòng & tài sản

- **PASS:** US-031 thêm phòng, US-032 sửa mô tả/giá/sức chứa, US-033 ảnh phòng, US-034 kiểm kê, US-035 sơ đồ trạng thái, US-036 bảo trì, US-038 lịch sử hợp đồng, US-039 biên bản bàn giao.
- **US-037 — BLOCKED:** Hậu kiểm PASS lưu/bỏ cờ ẩn trong MySQL, quyền sở hữu và loại phòng ẩn khỏi hai nguồn phòng có xác thực của cộng tác viên. Tiêu chí danh sách công khai chờ US-086 (Sprint 09).
- **US-040 — BLOCKED:** Hậu kiểm PASS cảnh báo thiếu giá, diện tích và ảnh. API quản lý tính cảnh báo từ dữ liệu MySQL mỗi lần tải. Tiêu chí chặn phát hành tin đồng bộ thiếu trường chờ luồng đăng tin Marketplace (US-081, Sprint 09). Biên bản bàn giao thuộc US-039. [Test Evidence](TEST_EVIDENCE.md#sprint-04--hậu-kiểm-us-037-và-us-040).

### Sprint 03 — Khu trọ & cấu hình

- **US-021 — DONE** (T-021-01 đến T-021-03). Chủ trọ đăng nhập, vào Dashboard, thêm khu trọ và thấy dữ liệu đã lưu cả sau khi tải lại.
- **US-022 — DONE** (T-022-01 đến T-022-03). Chủ sở hữu sửa tên, địa chỉ và tọa độ ngay trong danh sách. Prisma cập nhật `updatedAt` và form báo lỗi cạnh từng trường. Chrome DevTools MCP, API, MySQL local, 33 targeted tests, lint, typecheck và build PASS. Xem [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-022-sửa-thông-tin-khu-trọ).
- **US-023 — DONE** (T-023-01 đến T-023-03). Chủ sở hữu xác nhận ngưng hoạt động từ trang quản lý. MySQL lưu `INACTIVE`, chủ trọ vẫn thấy bản ghi, còn truy vấn tìm kiếm và nguồn phòng cộng tác viên loại khu trọ đã ngưng. Hợp đồng và hóa đơn được giữ. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-023-ngưng-hoạt-động-khu-trọ).
- **US-024 — DONE** (T-024-01 đến T-024-03). Chủ trọ tìm theo tên, lọc theo trạng thái và duyệt 10 khu trọ mỗi trang. API lọc theo chủ sở hữu trước khi đếm và phân trang. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-024-xem-danh-sách-và-lọc-khu-trọ).
- **US-025 — DONE** (T-025-01 đến T-025-03). Chủ sở hữu nhập mã BIN và số tài khoản ngân hàng theo khu trọ, kiểm tra dữ liệu trên màn hình xác nhận rồi lưu vào MySQL. Kiểm tra định dạng tại form và API. Tra cứu người thụ hưởng và tạo QR thuộc luồng thanh toán. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-025-tài-khoản-ngân-hàng-theo-khu-trọ).
- **US-026 — DONE** (T-026-01 đến T-026-03). Chủ sở hữu thêm đơn giá điện theo ngày và xem lại các bản giá cũ. Ngày trùng bị từ chối. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-026-giá-điện-theo-ngày-hiệu-lực).
- **US-027 — DONE** (T-027-01 đến T-027-03). Chủ sở hữu đặt giá nước theo đồng hồ hoặc theo người. Mỗi ngày hiệu lực lưu một bản giá và cách tính riêng. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-027-giá-nước-theo-ngày-và-cách-tính).
- **US-028 — DONE** (T-028-01 đến T-028-03). Chủ sở hữu thêm phí theo khu trọ, phòng hoặc người, đặt kỳ hiệu lực và xem số tiền dự kiến theo ngày và số lượng. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-028-phí-dịch-vụ-theo-kỳ).
- **US-029 — DONE** (T-029-01 đến T-029-03). Chủ sở hữu cấp và thu hồi quyền đọc nguồn phòng cho tài khoản cộng tác viên. Phiên hiện tại mất truy cập khu trọ đã thu hồi ngay ở request tiếp theo. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-029-phân-quyền-cộng-tác-viên-theo-khu-trọ).
- **US-030 — DONE** (T-030-01 đến T-030-03). Dashboard tổng hợp số phòng trống, đang thuê, bảo trì và trạng thái từng khu trọ thuộc chủ đăng nhập. Số liệu lấy từ Room trong MySQL. [Test Evidence](TEST_EVIDENCE.md#sprint-03--us-030-tổng-quan-khu-trọ-và-phòng).
- Giao diện tìm kiếm công khai thuộc Sprint 11.

---

## In Progress User Stories

### US-019: Quản lý các phiên đăng nhập ✅ (In Progress)
- **Status**: ĐANG LÀM
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 5
- **Dependencies**: US-006 ✅
- **Progress**: Implementation complete (schema, service, controller, routes)
- **Acceptance Criteria**:
  - ✅ Session model với userId, sessionToken, expiresAt
  - ✅ getUserSessions() trả về active sessions
  - ✅ deleteSession() xóa một session cụ thể
  - ✅ deleteAllSessions() xóa tất cả session của user
  - ✅ Session được tạo khi login
  - ✅ Session được xóa khi logout
  - ✅ GET /api/v1/sessions
  - ✅ DELETE /api/v1/sessions/:sessionId
  - ✅ DELETE /api/v1/sessions (all)

---

## Completed User Stories

### US-012: Đăng nhập và đăng xuất an toàn ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 8
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ Logout invalidate token phía server (tokenVersion increment)
  - ✅ Token đã logout bị từ chối 401 "Token invalidated"
  - ✅ JWT payload chứa tokenVersion, middleware đối chiếu DB
  - ✅ Middleware kiểm tra account status ACTIVE
  - ✅ /logout và /me yêu cầu authMiddleware
  - ✅ Migration `20261208193348_add_token_version_to_user` hợp lệ
- **Files Modified**: schema.prisma, authService.ts, authMiddleware.ts, authController.ts, authRoutes.ts + tests
- **Git Commits**: ee46ba5
- **Test Results**: 47/47 tests PASS

### US-015: Gán một tài khoản nhiều vai trò ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 3
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ ADMIN có thể gán nhiều roles cho bất kỳ user nào
  - ✅ Roles hợp lệ: LANDLORD, TENANT, COLLABORATOR, SEEKER, ADMIN
  - ✅ Chỉ ADMIN mới được gán role ADMIN
  - ✅ Phải có ít nhất 1 role
  - ✅ 400 nếu roles rỗng hoặc không hợp lệ
  - ✅ 404 nếu user không tồn tại
  - ✅ 401/403 nếu không có quyền ADMIN
- **Files Modified**: authService.ts, authController.ts, authController.test.ts, authService.test.ts, index.ts
- **Files Created**: server/src/routes/userRoutes.ts
- **Endpoint**: PATCH /api/v1/users/:id/roles
- **Test Results**: 77/77 tests PASS (11 new tests for US-015)

### US-017: CTV chỉ xem nguồn phòng được cấp phép ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 5
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ CTV chỉ xem houses được cấp phép qua house_collaborator table
  - ✅ GET /api/v1/collaborator/houses trả về houses + rooms của CTV
  - ✅ GET /api/v1/collaborator/rooms trả về rooms từ houses được cấp phép
  - ✅ 403 nếu CTV truy cập house không được cấp phép
  - ✅ Middleware collaboratorMiddleware verify permission
- **Files Modified**: schema.prisma, index.ts
- **Files Created**: 
  - server/src/middleware/collaboratorMiddleware.ts
  - server/src/middleware/collaboratorMiddleware.test.ts
  - server/src/controllers/collaboratorController.ts
  - server/src/controllers/collaboratorController.test.ts
  - server/src/routes/collaboratorRoutes.ts
- **Migration**: 20261209120111_add_house_collaborator
- **Test Results**: 10/10 tests PASS (6 middleware + 4 controller)
- **Lint/Typecheck/Build**: PASS

### US-018: Bảo vệ khỏi đăng nhập thử liên tục ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 3
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ Tối đa 5 lần đăng nhập thất bại trong 15 phút mỗi IP
  - ✅ Sau 5 lần thất bại, trả về HTTP 429 Too Many Requests
  - ✅ Header Retry-After chỉ thị thời gian chờ
  - ✅ Đăng nhập thành công xóa tất cả lần thất bại cho IP đó
  - ✅ Thời gian reset sau 15 phút kể từ lần thất bại đầu tiên
- **Files Modified**: authController.ts, authController.test.ts
- **Files Created**: server/src/middleware/rateLimitMiddleware.ts
- **Test Results**: 30/30 tests PASS (5 login tests including brute force tests)
- **Lint/Typecheck/Build**: PASS

### US-019: Quản lý các phiên đăng nhập ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 5
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ Session model với userId, sessionToken, userAgent, ipAddress, deviceInfo, expiresAt
  - ✅ Bi-directional relation với User model (sessions Session[])
  - ✅ Migration 20261209132655_add_session_model created and applied
  - ✅ createSession() trong authService để tạo session mới
  - ✅ getUserSessions() trả active sessions
  - ✅ deleteSession() xóa một session cụ thể
  - ✅ deleteUserSessions() xóa tất cả session của user
  - ✅ logout() xóa session + increment tokenVersion
  - ✅ login() tạo session khi thành công
  - ✅ GET /api/v1/sessions - list user sessions
  - ✅ DELETE /api/v1/sessions/:sessionId - delete specific session
  - ✅ DELETE /api/v1/sessions - delete all sessions
  - ✅ authMiddleware truyền token cho controller logout
- **Files Modified**: schema.prisma, authService.ts, authController.ts, authRoutes.ts, authMiddleware.ts
- **Test Results**: Type check passed
- **Lint/Typecheck/Build**: PASS

### US-020: Xem nhật ký thay đổi quyền nhạy cảm ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 3
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ AuditLog model với userId, action, resource, resourceId, changes, ipAddress, userAgent, createdAt
  - ✅ Migration 20261209142206_add_audit_log_model created and applied
  - ✅ logAuditEvent() function logs permission changes (ROLE_ASSIGNED, PASSWORD_RESET, COLLABORATOR_ADDED)
  - ✅ getAuditLogs() with filtering by action, resource, date range
  - ✅ GET /api/v1/audit-logs endpoint - paginated list (max 100 items/page)
  - ✅ Pagination support with limit/offset query params
  - ✅ ADMIN-only access (403 if not ADMIN)
  - ✅ 400 for invalid pagination params
  - ✅ Audit events logged on role assignment (PATCH /api/v1/users/:id/roles)
  - ✅ JSON changes stored with oldValue/newValue for tracking
- **Files Created**: 
  - server/src/services/auditService.ts
  - server/src/controllers/auditController.ts
  - server/src/routes/auditRoutes.ts
  - server/src/services/auditService.test.ts
  - server/src/controllers/auditController.test.ts
- **Files Modified**: 
  - server/prisma/schema.prisma (added AuditLog model)
  - server/src/index.ts (registered auditRoutes, exported prisma)
  - server/src/controllers/authController.ts (added logAuditEvent on role updates)
  - server/src/services/authService.ts (uses shared prisma instance)
- **Migration**: 20261209142206_add_audit_log_model (audit_logs table with indexes on user_id, action, created_at, resource)
- **Test Results**: 7+ tests for audit service (filtering, pagination, JSON parsing)
- **Lint/Typecheck/Build**: ✅ PASS
- **Git Commit**: 39a8486
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 3
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ Cập nhật fullName (non-empty string, trim check)
  - ✅ Cập nhật avatarUrl (max 500 chars)
  - ✅ Cập nhật một hoặc cả hai trường cùng lúc
  - ✅ Xác thực avatarUrl định dạng URL hợp lệ
  - ✅ 401 nếu chưa đăng nhập
  - ✅ 400 nếu fullName trống hoặc avatarUrl vượt giới hạn
- **Files Modified**: authController.ts, authRoutes.ts, authService.test.ts
- **Git Commits**: pending
- **Test Results**: 66/66 tests PASS (6 new updateProfile tests)

### US-013: Khôi phục mật khẩu qua liên kết có hạn ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 5
- **Dependencies**: US-006 ✅
- **Acceptance Criteria Met**:
  - ✅ Token reset mật khẩu ngẫu nhiên, hash trong DB
  - ✅ Token có thời hạn 1 giờ (expiresAt)
  - ✅ Token chỉ dùng một lần (usedAt tracking)
  - ✅ Không tiết lộ email có tồn tại hay không (email enumeration protection)
  - ✅ Giới hạn tần suất 3 lần trong 15 phút
  - ✅ Sau reset, vô hiệu hóa JWT cũ (tokenVersion increment)
  - ✅ Không log token/mật khẩu
  - ✅ Email adapter có thể thay thế (Console/SMTP)
  - ✅ Migration `20261208195527_add_reset_password_token` hợp lệ
- **Files Modified**: schema.prisma, authService.ts, authController.ts, authRoutes.ts + tests
- **Files Created**: utils/emailAdapter.ts
- **Git Commits**: (pending)
- **Test Results**: 57/57 tests PASS

### US-011: Tạo tài khoản bằng email và mật khẩu ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-09
- **Epic**: E02 - Tài khoản & phân quyền
- **Sprint**: Sprint 02
- **Story Points**: 5
- **Git Commits**: cb886ee, 08b8910
- **Test Results**: 42/42 PASS

### US-001: Ghi nhận persona của 4 nhóm người dùng ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: Prior to project setup
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Notes**: Documentation completed as part of planning

---

### US-002: Quản lý phạm vi MVP và tính năng mở rộng ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: Prior to project setup
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Notes**: MVP scope defined in Product Backlog and Master Plan

---

### US-003: Giao diện responsive trên điện thoại và desktop ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 8
- **Actual Hours**: ~2 hours
- **Acceptance Criteria Met**:
  - ✅ Trang chính hiển thị 360px và desktop không tràn ngang
  - ✅ Điều hướng thao tác được (mobile hamburger menu + desktop nav)
- **Files Created**: 
  - Layout.tsx, Header.tsx, Navigation.tsx, Footer.tsx
  - components/index.ts (exports)
- **Files Modified**: 
  - HomePage.tsx (uses Layout wrapper)
- **Test Evidence**: Tested 360px, 768px, 1440px viewports via Chrome DevTools MCP
- **Git Commit**: 1165e0f
- **Notes**: Reusable layout components for 6 user roles (guest, landlord, tenant, seeker, collaborator, admin)

---

### US-007: ERD và quy tắc nghiệp vụ chuẩn ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 3
- **Actual Hours**: ~1.5 hours
- **Acceptance Criteria Met**:
  - ✅ ERD mô tả khóa chính/ngoại, unique và quan hệ
  - ✅ Có quy tắc trạng thái
- **Files Created**:
  - docs/architecture/ERD.md (24 entities, PK/FK/unique/indexes/mermaid diagram)
  - docs/architecture/BUSINESS_RULES.md (status transitions, ownership, atomicity, validation)
- **Git Commit**: 8bd2fb7
- **Notes**: Design-only US — no migration. Each entity phased into Sprints 02–10. Schema consistent with MySQL 8.4 + Prisma (`prisma validate` passed).

---

### US-008: Công bố API contract OpenAPI ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 5
- **Actual Hours**: ~1.5 hours
- **Acceptance Criteria Met**:
  - ✅ Có route, request, response, HTTP error mẫu
  - ✅ API được kiểm thử (redocly lint — 0 errors)
- **Files Created**: `docs/api/openapi.yaml`
- **Git Commit**: d6e8145
- **Notes**: OpenAPI 3.0.3; 10 tag groups; 32 endpoints; IMPLEMENTED/PLANNED labels; cookieAuth; business rules embedded in descriptions

---

### US-009: Môi trường dev/test tách biệt ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 8
- **Actual Hours**: ~1 hour
- **Acceptance Criteria Met**:
  - ✅ Môi trường dev và test tách biệt (TEST_DATABASE_URL riêng)
  - ✅ Vitest 2.x cấu hình cho cả client và server
  - ✅ `npm test` chạy từ root — 16/16 tests pass
- **Files Created**: server/vitest.config.ts, server/src/test/utils.test.ts, client/src/test/setup.ts, client/src/test/components.test.tsx
- **Files Modified**: client/vite.config.ts, client/package.json, server/package.json, package.json, .env.example
- **Git Commit**: (pending)
- **Notes**: vitest@2 để tương thích vite@5; test DB = tromate_test tách biệt khỏi dev
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 5
- **Actual Hours**: ~3 hours
- **Acceptance Criteria Met**:
  - ✅ Design tokens (colors, typography, spacing) được áp dụng
  - ✅ Loading state (Spinner) được implement
  - ✅ Error state (ErrorMessage) được implement
  - ✅ Empty state (EmptyState) được implement
  - ✅ Foundation components (Button, Card) được tạo
  - ✅ Responsive layout với Tailwind CSS
- **Files Created**: Spinner.tsx, Button.tsx, Card.tsx, ErrorMessage.tsx, EmptyState.tsx
- **Files Modified**: index.css (design tokens), tailwind.config.js (extended theme), HomePage.tsx (use new components)
- **Git Commit**: (pending)
- **Notes**: Design token system via CSS custom properties và Tailwind @layer components

---

### US-006: Cấu hình MySQL và Prisma migration ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 3
- **Actual Hours**: ~1.5 hours
- **Acceptance Criteria Met**:
  - ✅ Migration chạy trên DB mới
  - ✅ Seed dữ liệu mẫu không chứa dữ liệu thật
- **Files Changed**: seed.ts (created), package.json (seed scripts), .env.example (security fix)
- **Git Commit**: 00f7a38
- **Notes**: Security fix applied — .env.example had real password; replaced with placeholder

---

### US-010: Tự động kiểm tra lint/typecheck/build trong CI ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 3
- **Actual Hours**: ~0.5 hours
- **Acceptance Criteria Met**:
  - ✅ Workflow chạy lint trên push/PR
  - ✅ Workflow chạy typecheck trên push/PR
  - ✅ Workflow chạy build trên push/PR
  - ✅ Trigger: push & pull_request vào main
  - ✅ Matrix: Node 18 và 20
- **Files Created**: `.github/workflows/ci.yml`
- **Git Commit**: 5995671
- **Notes**: Dùng `npm run test --if-present` để không fail khi chưa có test suite

---

### US-005: Khởi tạo monorepo client/server bằng TypeScript ✅
- **Status**: HOÀN THÀNH
- **Completed Date**: 2026-12-08
- **Epic**: E01 - Nền tảng & thiết kế
- **Sprint**: Sprint 01
- **Story Points**: 3
- **Actual Hours**: ~2 hours
- **Acceptance Criteria Met**:
  - ✅ Monorepo với client/server/shared
  - ✅ TypeScript strict mode enabled
  - ✅ Build/lint/typecheck hoạt động
  - ✅ Hot reload cho development
  - ✅ Cấu trúc folder rõ ràng
- **Files Created**: 28 files (package.json, tsconfig, client, server, shared)
- **Git Commit**: ab1939e
- **Notes**: MySQL 8.4.13 đã cài đặt, .env cần được tạo từ .env.example

---

## Blocked User Stories

None currently.

---

## Infrastructure Status

### Codebase
- **Status**: ✅ Created (US-005 Complete)
- **Repository**: ✅ Initialized (Git + main branch)
- **Monorepo**: ✅ Set up (npm workspaces)
- **Client**: ✅ Created (React + Vite + TypeScript + Tailwind)
- **Server**: ✅ Created (Node.js + Express + TypeScript)

### Database
- **Status**: ✅ Ready (US-006 Complete)
- **MySQL**: ✅ Running (8.4.13 on 127.0.0.1:3306)
- **Prisma**: ✅ Schema + migration applied (`20261208063334_init`)
- **Tables**: ✅ `_prisma_migrations`, `system_health`
- **Seed**: ✅ Fake data only (US-006 AC met)
- **ERD**: ❌ Not created (US-007)

### CI/CD
- **Status**: ✅ Configured (US-010 Complete)
- **Workflow**: `.github/workflows/ci.yml`
- **Triggers**: push + pull_request → main
- **Jobs**: lint, typecheck, build, test (Node 18 & 20 matrix)
- **Linting**: ✅ ESLint configured
- **Type Checking**: ✅ tsc --noEmit
- **Build**: ✅ npm run build
- **Testing**: ✅ --if-present (no test suite yet)

### Documentation
- **Status**: ✅ Partially Complete
- **CLAUDE.md**: ✅ Exists
- **Master Plan**: ✅ Created
- **Product Backlog**: ✅ Created
- **Sprint Backlog**: ✅ Created
- **ERD**: ❌ Not created
- **API Documentation**: ❌ Not created

### Governance
- **Status**: ✅ Complete
- **.claude/settings.json**: ✅ Created
- **.claude/rules/**: ✅ All rules created
- **.claude/skills/**: ✅ All skills created
- **.claude/agents/**: ✅ All agents created

---

## Next Steps

### Immediate (Ready to Start)

1. **Initialize Project Structure**
   - Set up monorepo with client and server
   - Configure TypeScript
   - Set up Tailwind CSS
   - Create basic folder structure
   - Related US: US-005

2. **Database Setup**
   - Install and configure MySQL
   - Initialize Prisma
   - Create initial ERD
   - Set up migrations
   - Related US: US-006, US-007

3. **Development Environment**
   - Create .env.example
   - Configure dev/test environments
   - Set up hot reloading
   - Related US: US-009

4. **CI/CD Pipeline**
   - Set up GitHub Actions or similar
   - Configure linting (ESLint)
   - Configure type checking (TypeScript)
   - Configure build checks
   - Related US: US-010

### Short-term (Sprint 01)

After infrastructure is ready:
- US-003: Responsive UI foundation
- US-004: Design system (design tokens, components)
- US-008: OpenAPI contract definition

### Sprint 02 Preparation

Dependencies from Sprint 01 must be complete:
- US-005 (Monorepo) → Required for all backend/frontend work
- US-006 (Database) → Required for all data-related US
- US-007 (ERD) → Guides database schema design

---

## Known Issues

None currently. Project has not started implementation.

---

## Risks & Concerns

### High Priority

1. **14 US mới thiếu thông tin quan trọng** ⚠️ **NEW**
   - Risk: US-120 đến US-133 thiếu Priority, Estimation, Acceptance Criteria
   - Impact: Không thể lập kế hoạch triển khai
   - Mitigation: Yêu cầu Product Owner bổ sung ASAP

2. **Quyết định phân bổ Sprint cho US mới** ⚠️ **NEW**
   - Risk: Chưa rõ US mới thuộc Sprint nào
   - Impact: Có thể ảnh hưởng timeline (24 tuần → 28 tuần nếu tạo Sprint mới)
   - Mitigation: Product Owner chọn Option 1, 2 hoặc 3 trong sync report

3. **Tính năng bứt phá có phù hợp MVP không?** ⚠️ **NEW**
   - Risk: 5 tính năng bứt phá có thể làm trễ MVP deadline
   - Impact: MVP có thể không hoàn thành đúng 27/12/2026
   - Mitigation: Dời Trust Passport, TrueRent sang R3; giữ Vacancy Evidence trong MVP

4. **No codebase exists yet**
   - Risk: Starting from zero
   - Mitigation: Follow US-005, US-006 carefully; use proven stack

5. **Team capacity unknown**
   - Risk: 24-week plan may not align with actual capacity
   - Mitigation: Track velocity starting Sprint 01, adjust scope

6. **10-week demo expectation vs 24-week plan**
   - Risk: Mismatch between timeline and scope
   - Mitigation: Clarify actual demo scope, prioritize ruthlessly

### Medium Priority

1. **ERD not yet designed**
   - Risk: May discover schema issues mid-project
   - Mitigation: Complete US-007 early in Sprint 01

2. **Testing strategy not finalized**
   - Risk: May accumulate tech debt without tests
   - Mitigation: Set up testing early (US-010), enforce DoD

3. **Security requirements are strict**
   - Risk: May slow down development
   - Mitigation: Security is non-negotiable; build it right from the start

---

## Team Notes

### Development Approach
- Following TDD where appropriate
- Code reviews mandatory
- No features outside approved backlog
- Definition of Done must be met for all US

### Communication
- Use CURRENT_STATUS.md for status updates
- Use DECISIONS.md for technical decisions
- Use TEST_EVIDENCE.md for test results
- Update after each US completion

---

## Velocity Tracking

### Sprint 01 (Planned)
- **Planned**: 10 US, 53 story points, 126 hours
- **Actual**: 4/10 US done (US-001, US-002, US-005, US-006)
- **Velocity**: 4 US / 9 story points so far

### Overall Velocity
- **Average**: TBD (need data from Sprint 01)
- **Trend**: N/A

---

## Progress by Epic

| Epic | Name | Total US | Completed | In Progress | %  |
|------|------|----------|-----------|-------------|-----|
| E01 | Nền tảng & thiết kế | 10 | 3 | 0 | 30% |
| E02 | Tài khoản & phân quyền | 10 | 2 | 0 | 20% |
| E03 | Khu trọ & cấu hình | 10 | 0 | 0 | 0% |
| E04 | Phòng & tài sản | 10 | 0 | 0 | 0% |
| E05 | Hợp đồng & cư dân | 10 + 2* | 0 | 0 | 0% |
| E06 | Điện nước & dịch vụ | 10 | 0 | 0 | 0% |
| E07 | Hóa đơn & công nợ | 10 | 0 | 0 | 0% |
| E08 | VietQR & thanh toán | 10 | 0 | 0 | 0% |
| E09 | Bài đăng & mạng xã hội | 10 + 1* | 0 | 0 | 0% |
| E10 | 1-Click Sync & CTV | 10 + 3* | 0 | 0 | 0% |
| E11 | Bản đồ, tìm kiếm & chat | 10 | 0 | 0 | 0% |
| E12 | Kiểm duyệt, vận hành & QA | 10 + 2* | 0 | 0 | 0% |
| **E13** | **Trust & Verification** ⚠️ | **3*** | 0 | 0 | 0% |
| **E14** | **TrueRent Calculator** ⚠️ | **3*** | 0 | 0 | 0% |

**Total**: 133 US (120 original + 8 proposed reassignment + 6 new epic), 4 completed (3.0%)

**Notes**:
- `*` = US đề xuất phân bổ, chưa chính thức
- E13, E14 = Epic mới đề xuất (Option 1 trong sync report)
- E05 +2: US-129, US-130 (RentSafe)
- E09 +1: US-131 (Social Bridge)
- E10 +3: US-126, US-127, US-128 (Vacancy Evidence)
- E12 +2: US-132, US-133 (Documentation)
- E13: US-120, US-121, US-122 (Trust Passport)
- E14: US-123, US-124, US-125 (TrueRent Calculator)

⚠️ **Chờ quyết định chiến lược** từ Product Owner về phân bổ Epic/Sprint cho US mới

---

## Recent Updates

### 2026-12-08 — US-006 Completed ✅

- ✅ MySQL + Prisma migration confirmed working (`20261208063334_init`)
- ✅ Seed file created with fake data only
- ✅ Backend health endpoint: `{"status":"ok","database":"connected"}`
- ✅ Frontend integration verified via Chrome DevTools
- ✅ Security fix: `.env.example` real password replaced with placeholder
- ✅ Lint / typecheck / build all pass

### 2026-12-09 — US-011 Completed ✅

**Sprint 02 - Authentication & Authorization**

- ✅ 42/42 tests pass (authService 9, authController 7, authMiddleware 6, validation 9, utils 11)
- ✅ Root cause: `vi.mock()` inside test body (hoisted before variable init) and `vi.mocked(realFunction)` on non-mock functions — fixed with `vi.hoisted()` + static imports + per-test mock setup
- ✅ Lint, typecheck, build pass
- ✅ Commits: cb886ee (implementation), 08b8910 (test fixes), pushed to origin/main

### 2026-12-08 — US-011 In Progress 🔄

**Sprint 02 - Authentication & Authorization**

- ✅ User model added to Prisma schema with email, passwordHash, fullName, roles, status
- ✅ Migration `20261208090115_add_user_model` created and applied
- ✅ AuthService: register(), login(), getUserById() with bcrypt (cost 10)
- ✅ AuthController: register, login, logout, me endpoints
- ✅ AuthMiddleware: JWT verification, role-based access control
- ✅ Validation: Zod schemas for register/login with email/password validation
- ✅ JWT token generation with 7-day expiry
- ✅ httpOnly cookie authentication (`tromate_token`)
- ✅ Typecheck passed (17 test files)
- **Test Files**: authController.test.ts, authService.test.ts, authMiddleware.test.ts, validation.test.ts

**Dependencies Met**:
- US-005 (Monorepo) ✅
- US-006 (Database) ✅

### 2024-12-07 — Product Backlog Updated ⚠️

**MAJOR UPDATE**: Product Backlog đã được cập nhật với **14 User Stories mới**

**Changes**:
- ✅ Phát hiện 14 US mới: US-120 đến US-133
- ✅ Tính năng bứt phá TrọMate được bổ sung:
  - Trust Passport (US-120, US-121, US-122)
  - TrueRent Calculator (US-123, US-124, US-125)
  - Vacancy Evidence (US-126, US-127, US-128)
  - RentSafe Checklist (US-129, US-130)
  - Social Bridge (US-131)
- ⚠️ 8 US thiếu Priority và Estimation (US-126 to US-133)
- ⚠️ 14 US thiếu Acceptance Criteria
- ⚠️ 3 US có lỗi chính tả/mô tả (US-126, US-128, US-133)
- ✅ Tạo báo cáo đồng bộ: `docs/PRODUCT_BACKLOG_SYNC_REPORT.md`

**Status**: Chờ Product Owner bổ sung thông tin cho US mới

**Actions Required**:
1. Product Owner bổ sung Priority cho US-126 đến US-133
2. Product Owner bổ sung Estimation cho US-120 đến US-133
3. Product Owner viết Acceptance Criteria cho US-120 đến US-133
4. Quyết định phân bổ Sprint: Option 1 (tạo Sprint 13-14), Option 2 (tích hợp vào Sprint hiện có), hoặc Option 3 (dời sang R3)

### 2024-12-07 — Claude Code Setup Complete

- ✅ Created .claude governance structure
- ✅ Created architecture, database, security, and backlog rules
- ✅ Created implement-us, qa-testing, sprint-review skills
- ✅ Created backend-reviewer, qa-engineer, security-reviewer agents
- ✅ Extracted and documented Product Backlog (original 125 US)
- ✅ Extracted and documented Sprint Backlog
- ✅ Created Master Plan summary
- ✅ Created CURRENT_STATUS.md (this file)
- 📝 Ready to begin Sprint 01 implementation

---

## References

- **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`
- **Sprint Backlog**: `docs/requirements/SPRINT_BACKLOG.md`
- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Test Evidence**: `docs/TEST_EVIDENCE.md`
- **Decisions**: `docs/DECISIONS.md`
