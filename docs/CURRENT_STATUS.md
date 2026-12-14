# TrọMate — Current Status

**Project**: PropTech All-in-One (TrọMate)
**Last Updated**: 2026-12-14 (Hoàn thành US-132 Báo cáo Đồ án chuyên ngành TrọMate — 132/134 US DONE)
**Current Sprint**: Pre-Defense Packaging — Đã hoàn tất 100% chức năng phần mềm & quyển Báo cáo Đồ án (`US-132` DONE); chỉ còn `US-040` PARTIAL (chờ ảnh bàn giao thực tế) & `US-133` NOT STARTED (chờ biên nhận nộp báo cáo trước 27/12/2026)

---

## Premium UI Checkpoint

- **Checkpoint 1 — PASS (2026-12-10).** Nghiệm thu trang chủ, menu, biểu mẫu tiêu chí và các liên kết trên Chrome desktop và mobile. Mốc giao diện ban đầu là `594cf4c`. [Test Evidence](TEST_EVIDENCE.md#premium-ui--checkpoint-1-trang-chủ).
- **Checkpoint 2 — PASS giao diện (2026-12-10).** Trang `/tim-phong` nhận từ khóa, khu vực, giá, diện tích và loại phòng. URL lưu các tiêu chí đã áp dụng. Tin đăng công khai đang phát triển, phụ thuộc US-086 của Sprint 09 và chức năng tìm kiếm Sprint 11. [Test Evidence](TEST_EVIDENCE.md#premium-ui--checkpoint-2-trang-tìm-phòng).
- **Meta Astryx UI Redesign (Checkpoints A–D) — PASS (2026-12-10).** Đã nâng cấp `client` lên React 19 (`19.3.1`), tích hợp `@astryxdesign/core@0.7.22`, `@astryxdesign/theme-neutral@0.7.22` và `@stylexjs/stylex` với nhận diện Navy + Cyan của TrọMate (`Theme`, `ToastViewport`, `Button`, `Card`, `Badge`, `Banner`, `EmptyState`, `Spinner`, `Skeleton`, `Dialog`). Nâng cấp Sidebar phân nhóm, Auth split-panel (`/login`, `/signup`), Dashboard KPI lấy dữ liệu thật từ MySQL (`/api/v1/houses/overview` & `/api/v1/invoices/owner`), Quản lý khu trọ & tổng quan phòng, Điện nước & Hóa đơn, Trang chủ & Tìm phòng. Không thay đổi Prisma schema, không thay đổi logic tiền/phân quyền, không bắt đầu Sprint 08. [Test Evidence](TEST_EVIDENCE.md#meta-astryx-ui-redesign-checkpoints-ad).

## Project Overview

**Status**: Sprint 01–12 hoàn thành (119/120 US DONE, US-040 PARTIAL); Phase 1 TrueRent (5/5 US DONE), Phase 2 Trust Passport, TrueRent Comparison & Social Bridge (7/7 US DONE) và Báo cáo Đồ án chuyên ngành (`US-132` DONE) đã hoàn tất nghiệm thu.
**Total User Stories**: 134 (hợp nhất từ 133 dòng `ProductBacklog.xlsx` + 120 US `Sprint_Backlog_PropTech_120_US_V4.xlsx` theo Phương án A `ADR-020`)
**Completed (DONE)**: 132 US
**Partial**: 1 US (`US-040` — code & test đã PASS, chờ Chủ trọ/Nhóm cung cấp ảnh chụp phòng bàn giao thực tế)
**Needs Review**: 0 US
**Not Started**: 1 US (`US-133` Nộp báo cáo — chờ sinh viên in nộp và nhận xác nhận thực tế trước hạn 27/12/2026)

**Progress**: 98.5% (132/134 US — 100% chức năng phần mềm & bộ tài liệu báo cáo đồ án đã hoàn tất)

---

## Sprint Status

### Sprint 12 — Kiểm duyệt, vận hành & QA (2026-12-11)

- **PASS (9/10):** US-111–119. **PARTIAL:** US-120 (xem lý do bên dưới). `US-040` vẫn `PARTIAL`. Không triển khai US-121..US-133.
- **Migration:** `20261211000500_sprint12_moderation_and_maintenance` (không phá hủy) đã áp dụng trên `tromate_test` (`3307`) và `tromate` (`3306`) — 27/27 migrations.
- **Tính năng hoạt động thật:** báo cáo bài kèm mức độ (`US-111`); hàng đợi `/admin/moderation` lọc trạng thái/mức độ, ghi moderator+time (`US-112`); ẩn/khôi phục bài có lý do + AuditLog (`US-113`); `/notifications` gửi lý do + link hướng dẫn, không lộ người báo cáo (`US-114`); `/maintenance` ticket bảo trì cho khách thuê (`US-115`) và cập nhật tiến độ cho chủ trọ (`US-116`); bộ test công thức tiền (`US-117`) và P0 acceptance (`US-118`); `scripts/backup-restore-verify.ps1` phục hồi thử 44/44 bảng (`US-119`).
- **US-120 PARTIAL:** đã có README, SRS, ERD (+as-built), test evidence, DEMO_SCRIPT và diễn tập E2E; chưa đủ "không còn lỗi blocker" vì `npm audit` còn 4 high + 1 moderate (cần nâng major), 7 US `NEEDS REVIEW`, `US-040` `PARTIAL`, chưa đo hiệu năng tải.
- **Lỗi tích hợp đã sửa:** `Layout.tsx` chuẩn hóa `user.roles` (chuỗi/mảng) — khách thuê/ADMIN trước đây nhận sai vai trò hiển thị.
- **Kiểm thử:** `moderation.test.ts` 2/2, `p0Acceptance.test.ts` 3/3, toàn bộ server **277/277 PASS** (29 files, DB test `3307`), client **12/12 PASS**, `lint` 0 errors, `typecheck` & `build` PASS, Chrome CDP E2E Sprint 12 **12/12 PASS**; diễn tập lại Sprint 09 (11/11), 10 (9/9), 11 (9/9). Xem [Test Evidence](TEST_EVIDENCE.md#sprint-12--kiểm-duyệt-vận-hành--qa-us-111-đến-us-120).

### Sprint 11 — Bản đồ, tìm kiếm & chat (hoàn thành 2026-12-10)

- **PASS (10/10):** US-101–110. Giữ nguyên `US-040` ở trạng thái `PARTIAL` theo đúng yêu cầu; chưa bắt đầu Sprint 12.
- **Migration:** `20261211000400_sprint11_map_and_chat` (không phá hủy — thêm `latitude`, `longitude`, `blur_location` trên `post`, tạo `conversation`, `message`, `user_block`, `chat_report`) đã áp dụng sạch trên `tromate_test` (`3307`) và `tromate` (`3306`) — 26/26 migrations.
- **Tính năng hoạt động thật:**
  - `US-101` & `US-102`: Bản đồ **Split-View Leaflet** trên `/tim-phong` đồng bộ danh sách ↔ ghim giá (`4.5 tr`), hiển thị attribution `© OpenStreetMap contributors`, mobile dùng tab `Danh sách` / `Bản đồ giá`, loại trừ tuyệt đối tin `RENTED`.
  - `US-103`, `US-104`, `US-105`, `US-106`: Tìm kiếm bán kính dùng `MySQL ST_Distance_Sphere(POINT(lng, lat), POINT(centerLng, centerLat))`, gợi ý địa chỉ có debounce 300ms + TTL cache + nhập tọa độ thủ công khi lỗi API, lọc kết hợp giá + bán kính + tiện ích, làm mờ tọa độ ~180m bảo vệ vị trí chủ nhà và hiển thị khoảng cách `km`.
  - `US-107`, `US-108`, `US-109`, `US-110`: Hội thoại gắn bài đăng từ `/posts/:id`, Socket.IO xác thực JWT + lưu MySQL + resync khi reconnect, hộp thư `/chat` phân trang kèm đếm `unread` chính xác và đánh dấu đã đọc, báo cáo spam & chặn người dùng có lý do (ngăn gửi tin mới `403 USER_BLOCKED`).
- **Kiểm thử:** `mapAndChat.test.ts` **2/2 PASS**, toàn bộ server **272/272 PASS** (27 files, DB test `3307`), client **12/12 PASS**, `lint` 0 errors, `typecheck` & `build` PASS, Chrome CDP E2E **9/9 PASS** trên stack cô lập (`3002`/`5180`/`3307`). Xem [Test Evidence](TEST_EVIDENCE.md#sprint-11--bản-đồ-tìm-kiếm--chat-us-101-đến-us-110).

### Sprint 10 — Đồng bộ 1 chạm & CTV (hoàn thành 2026-12-10)

- **PASS (10/10):** US-091–100 + gỡ **BLOCKED → DONE cho US-037** (phòng ẩn không xuất hiện trên bảng tin công khai, không đăng 1 chạm được và không hiện trong kho CTV, dữ liệu quản trị giữ nguyên). Với **US-040**, cơ chế cảnh báo thiếu giá/diện tích/ảnh và chặn phát hành đồng bộ (`400 ROOM_INCOMPLETE_FOR_SYNC`) đã PASS test tự động nhưng giữ trạng thái `PARTIAL` theo yêu cầu đối chiếu bằng chứng ảnh bàn giao thực tế.
- **Migration:** `20261211000300_sprint10_sync_and_ctv` (không phá hủy — thêm cột `status/invited_by/accepted_at/revoked_at` trên `house_collaborators`, thêm `needs_update/needs_update_reason/sync_snapshot/referral_code` trên `post`, tạo `listing_room_link` và `referral_lead`) đã áp dụng sạch trên cả `tromate_test` (`3307`) và `tromate` (`3306`) — 25/25 migrations.
- **Tính năng hoạt động thật:**
  - `US-091`, `US-092`, `US-093`: Xem trước tin từ phòng trống (chỉ trường công khai, không lộ CCCD/hợp đồng), xuất bản 1 chạm từ `/houses/:id/rooms` với khóa hàng `FOR UPDATE`, chống đăng trùng đồng thời (`[201, 409]`) và cho phép cập nhật tại chỗ (`updateExisting: true`).
  - `US-094`, `US-095`, `US-096`: Kích hoạt hợp đồng `ACTIVE` tự chuyển bài gắn phòng sang `RENTED` + `AuditLog`; sửa giá/ảnh phòng tự gắn cờ `needs_update` mà không ghi đè nội dung tác giả đã biên tập; mở lại bài `RENTED` yêu cầu phòng `AVAILABLE` + xác nhận xem trước + `AuditLog`.
  - `US-097`, `US-098`, `US-099`, `US-100`: Luồng mời/chấp nhận/thu hồi CTV theo khu trọ không lộ số liệu tài chính; kho nguồn phòng CTV chỉ hiển thị phòng `AVAILABLE` không ẩn thuộc liên kết `ACTIVE`; CTV đăng bài kèm `referralCode` duy nhất (không có quyền sửa phòng); người tìm trọ gửi lead ghi nhận timestamp, trạng thái & hoa hồng `UNPAID` (không tự động xác nhận `PAID`).
- **Kiểm thử:** `syncAndCtv.test.ts` **3/3 PASS**, toàn bộ server **270/270 PASS** (26 files, DB test `3307`), client **12/12 PASS**, `lint` 0 errors, `typecheck` & `build` PASS, Chrome CDP E2E **9/9 PASS** trên stack cô lập (`3002`/`5180`/`3307`). Xem [Test Evidence](TEST_EVIDENCE.md#sprint-10--đồng-bộ-1-chạm--ctv-us-091-đến-us-100--us-037).

### Sprint 09 — Bài đăng & mạng xã hội / Marketplace (hoàn thành 2026-12-10)

- **PASS (10/10):** US-081–090. Triển khai đầy đủ API `/api/v1/posts` và giao diện Astryx Marketplace (`HomePage`, `/tim-phong`, `/posts/:id`, `/marketplace`) dùng dữ liệu thực MySQL, không tin giả, không lộ email/SĐT/CCCD/hợp đồng.
- **Migration:** `20261211000200_sprint09_marketplace_posts` (không phá hủy — tạo `post`, `post_photo`, `post_like`, `saved_post`, `comment`, `post_report`) đã áp dụng sạch trên cả `tromate_test` (`3307`) và `tromate` (`3306`) — 24/24 migrations.
- **Tính năng hoạt động thật:**
  - `US-081`: Tạo bài `FOR_RENT` ở trạng thái `DRAFT`, bắt buộc tiêu đề/giá/vị trí, validate ảnh (chặn `javascript:`/định dạng lạ), hỗ trợ liên kết phòng `AVAILABLE` & không ẩn, kiểm tra quyền chủ trọ và CTV (`HouseCollaborator`).
  - `US-082` & `US-083`: Tạo bài ở ghép `ROOMMATE` (bắt buộc mô tả + phạm vi chia sẻ, có báo cáo bài chống trùng `409`); tạo bài `REVIEW` (bắt buộc nội dung ≥ 20 ký tự + 1–5 sao, vào trạng thái `PENDING_REVIEW` chờ quản trị viên duyệt).
  - `US-084` & `US-085`: Chỉ tác giả được sửa bài, tự động lưu `updatedAt` và giữ nguyên `moderationStatus`; ẩn (`HIDDEN`) / đóng (`CLOSED`) loại ngay khỏi bảng tin công khai nhưng giữ lịch sử cho tác giả.
  - `US-086` & `US-087`: Bảng tin công khai có cursor pagination chống lặp trang, chỉ trả bài `PUBLISHED` + `APPROVED` và tự động loại phòng đã ẩn hoặc chuyển `OCCUPIED`; lọc theo từ khóa, khu vực, loại bài, khoảng giá (`minPrice <= maxPrice`), diện tích & loại phòng.
  - `US-088`, `US-089`, `US-090`: Like/Unlike unique `(postId, userId)` cập nhật đếm tức thì; Save/Unsave unique kèm tab `Bài đã lưu` chỉ chủ tài khoản thấy; Bình luận & trả lời nhiều cấp xác thực `parentId`, lọc mã độc XSS, cho phép tác giả sửa/xóa bình luận.
- **Kiểm thử:** `posts.test.ts` **4/4 PASS**, toàn bộ server **267/267 PASS** (25 files, DB test `3307`), client **12/12 PASS**, `lint` 0 errors, `typecheck` & `build` PASS, Chrome CDP E2E **11/11 PASS** trên stack cô lập (`3002`/`5180`/`3307`). Xem [Test Evidence](TEST_EVIDENCE.md#sprint-09--marketplace-bài-đăng--mạng-xã-hội-us-081-đến-us-090).

### Sprint 08 — Thanh toán & VietQR (hoàn thành 2026-12-10)

- **PASS (10/10):** US-071–080. Toàn bộ tiền tệ dùng `Prisma.Decimal` & cột `DECIMAL(12,2)`, khóa dòng hóa đơn (`SELECT ... FOR UPDATE`), không tự động đánh dấu `PAID` khi tạo VietQR.
- **Migration:** `20261211000100_sprint08_payments_and_reminders` (không phá hủy — bổ sung cột đối soát/đảo giao dịch trên `payments` và tạo bảng `payment_reminder_settings`, `payment_reminder_logs`) đã áp dụng sạch trên cả `tromate_test` (`3307`) và `tromate` (`3306`).
- **Tính năng hoạt động thật:**
  - `US-071` & `US-072`: Sinh payload **VietQR EMVCo NAPAS 247** kèm CRC-16 kiểm tra hợp lệ BIN/tài khoản/số tiền/mã hóa đơn, hiển thị QR quét thật trong Astryx `VietQrModal` kèm nút sao chép số tiền và nội dung chuyển khoản.
  - `US-073`: Khách thuê gửi thông báo đã chuyển khoản chỉ tạo `PENDING_VERIFICATION` (không đổi `paidAmount`/`status`), chặn quá số dư và chặn trùng mã tham chiếu ngân hàng.
  - `US-074` & `US-075`: Chủ trọ xác nhận giao dịch hoặc ghi thu trực tiếp toàn phần/từng phần (`PARTIALLY_PAID` / `PAID`), chống xác nhận đồng thời hai lần (`[200, 409]`), số dư `total - paid` không âm, ghi `AuditLog`.
  - `US-076`: Hủy/đảo giao dịch `CONFIRMED` (`REVERSED`) bắt buộc lý do, lưu `AuditLog` và tự động tính lại `paidAmount` và trạng thái hóa đơn.
  - `US-077` & `US-078`: Màn hình `/payments` đối soát, lọc giao dịch chưa đối soát; chia sẻ hóa đơn qua Web Share API có fallback copy link trung thực.
  - `US-079` & `US-080`: Cấu hình bật/tắt nhắc nợ theo kỳ & số tiền tối thiểu chống gửi trùng ở DB (`UNIQUE(invoice_id, period_month)`); báo cáo thực thu (`CONFIRMED`) và công nợ theo khu trọ/khoảng ngày.
- **Kiểm thử:** `payments.test.ts` **9/9 PASS**, toàn bộ server **263/263 PASS** (24 files, DB test `3307`), client **12/12 PASS**, `lint` 0 errors, `typecheck` & `build` PASS, trình duyệt Chrome CDP E2E **11/11 PASS**. Xem [Test Evidence](TEST_EVIDENCE.md#sprint-08--thanh-toán-và-vietqr-us-071-đến-us-080).

### Sprint 07 — Hóa đơn & công nợ (chốt nghiệm thu 2026-12-10)

- **PASS (10/10):** US-061–070. Bằng chứng: 72 test tiện ích/hóa đơn/tiền (`invoices.audit.test.ts` 24, `invoices.rules.test.ts` 19, `money.test.ts` 15, `utilities.test.ts` 8, `invoices.test.ts` 6), trình duyệt `/invoices` 30/31 bước và trình duyệt liên thông `/utilities` → `/invoices` **20/20 bước PASS** trên stack cô lập (DB `3307`, backend `3002`, frontend `5180`). Xem [Test Evidence](TEST_EVIDENCE.md#chốt-nghiệm-thu-sprint-07).
- **US-064 (PASS):** phí `HOUSE` chia đều theo phòng có hợp đồng ACTIVE trong kỳ, phần dư phân bổ theo thứ tự mã phòng tự nhiên (`ADR-013`); phí chỉ tính trong thời hạn cấu hình. Nước `PER_PERSON` ưu tiên đơn giá hiệu lực của khu trọ (`UtilityRate` theo `BUSINESS_RULES.md` §1 & `ERD.md` §4.3) khi nhất quán, và từ chối `409 WATER_BILLING_CONFLICT` (không tự chọn ngầm) nếu mâu thuẫn với `UtilityMeter.billingMode` hoặc có chỉ số đồng hồ nước cùng kỳ (`ADR-015`).
- **US-065 (PASS):** mọi phép tính tiền dùng `Prisma.Decimal`, làm tròn `ROUND_HALF_UP` đến đồng ở từng dòng, tổng bằng đúng tổng các dòng đã làm tròn (`ADR-012`).
- **US-066 (PASS):** hóa đơn `ISSUED` bất biến (dòng chi tiết và `snapshot` đóng băng); điều chỉnh sau phát hành bằng `VOID` bắt buộc lý do + lập hóa đơn thay thế liên kết `replacesInvoiceId` trong cùng một giao dịch, bảo đảm tối đa 1 hóa đơn hiệu lực (khác `VOID`) cho mỗi `contractId + periodMonth` ở cả tầng dịch vụ và chỉ mục duy nhất MySQL `invoices_one_effective_per_period` (`ADR-014`).
- **Dữ liệu tiền:** `invoices`, `invoice_items`, `payments` đã chuyển sang `DECIMAL(12,2)` (sao lưu kiểm chứng 28/28 bảng, đối chiếu từng dòng). Chi tiết: [MIGRATION_PLAN_MONEY_DECIMAL.md](MIGRATION_PLAN_MONEY_DECIMAL.md).
- **Kiểm thử giao diện `/utilities` → `/invoices`:** đã sửa lỗi `UtilitiesPage.tsx` không tự làm mới `previousIndex` ngay sau khi ghi chỉ số đầu tiên và bổ sung liên kết Sidebar `/utilities` cho khách thuê (`US-059`); kiểm thử trình duyệt Chrome CDP 20/20 PASS (desktop `1440x900` và mobile `390x844` không tràn ngang).
- **Đối chiếu Sprint Report (`docs/TROMATE_SPRINT_REPORT.xlsx`):** 133 US từ `ProductBacklog.xlsx` (120 US phân 12 Sprint theo `Sprint_Backlog_PropTech_120_US_V4.xlsx`, 13 US chưa phân Sprint): **61 US DONE** (đủ bằng chứng AC + UI/API), **7 US NEEDS REVIEW** (`US-014..US-020` Sprint 02: đã hoàn thành backend + Vitest nhưng chờ rà soát UI riêng), **2 US BLOCKED** (`US-037`, `US-040` chờ Marketplace Sprint 09), **63 US NOT STARTED** (`US-071..US-133`).
- **Môi trường test:** MySQL riêng `127.0.0.1:3307` (`tromate_test`, xem [TEST_DATABASE.md](TEST_DATABASE.md)); `guardDatabase.ts` chặn Vitest chạm vào DB phát triển `tromate` (`3306`). Toàn bộ bộ test server 254/254 và client 12/12 PASS.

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

## Final QA & Release Readiness (2026-12-11)

- **Kết luận phát hành: NOT READY (READY có điều kiện cho demo nội bộ).** Lý do: 2 cảnh báo `npm audit` còn lại (react-router high + react-router-dom moderate, cần nâng major v7; đã đánh giá không khai thác được trong app), `US-040` PARTIAL (thiếu ảnh bàn giao thực tế), `US-120` PARTIAL, giới hạn đã biết: xoá 1 phiên đơn lẻ chưa thu hồi JWT; rate limiter lưu trong bộ nhớ, chưa cấu hình `trust proxy`.
- **Lỗi bảo mật đã sửa (có test `releaseAudit.test.ts`):** đăng ký tự chọn vai trò ADMIN; `PATCH /auth/roles/:id` không giới hạn quyền; khóa đăng nhập không chặn trước khi xét mật khẩu; CTV REVOKED/INVITED vẫn xem phòng; `GET /audit-logs` luôn 500 và không giới hạn ADMIN; `GET /auth/sessions` lộ JWT; "đăng xuất mọi nơi" không vô hiệu JWT; XSS (popup bản đồ, link thông báo, sanitize tin đăng); validation hồ sơ; thêm rate limit đăng ký & chat; `ws` được vá bằng `overrides` (8.23.2).
- **7 US Sprint 02 (US-014..020): chuyển `DONE`** dựa trên test HTTP thực + sửa lỗi ở trên. AC chỉ ở mức API (không có màn hình riêng) — đề nghị Product Owner xác nhận.
- **Tiến độ chính xác:** 118 DONE, 2 PARTIAL (`US-040`, `US-120`), 13 NOT STARTED (`US-121..133`, chưa phân Sprint). Không triển khai US-121..133.
- **Kiểm thử:** server **295/295 PASS** (31 file, DB test `3307`), client 12/12, `lint` 0 error, `typecheck` & `build` PASS, Chrome CDP E2E (desktop + mobile 390px) 12/12, E2E đa vai trò `releaseE2E.test.ts` 10/10, backup/restore `RESTORE VERIFIED` 44 bảng.
- **Hiệu năng (đo thật, 300 req, concurrency 20):** xem [TEST_EVIDENCE](TEST_EVIDENCE.md#final-qa--release-readiness). Điểm nóng: tìm bán kính + tiện ích p50 398 ms.
- **Chưa kiểm thử (NOT TESTED):** accessibility bằng công cụ chuyên dụng (chỉ có kiểm tra không tràn ngang mobile), stress trên hạ tầng thật, trust proxy/HTTPS production.
## Final Stabilization & Release Gate (2026-12-11)

- **Trạng thái phát hành: READY có điều kiện (demo/bảo vệ nội bộ); NOT READY cho production thật** vì: `US-040` PARTIAL (chưa có ảnh bàn giao thực tế), `US-120` PARTIAL (xung đột ID giữa `ProductBacklog.xlsx` và Sprint Backlog V4, chờ PO), chưa kiểm chứng `TRUST_PROXY`/HTTPS trên môi trường triển khai thật, rate limiter còn lưu trong bộ nhớ một tiến trình.
- **Đã sửa:** thu hồi JWT khi xóa một phiên đơn lẻ (tombstone + `jti` duy nhất); `TRUST_PROXY` cấu hình được (mặc định tắt, từ chối `true`); tìm bán kính dùng bounding box bảo thủ + lọc tiện ích chỉ tải `{id, amenities}` (kết quả khớp brute-force 4/4); 7 ô nhập thiếu nhãn ở `/utilities`, `/invoices` (a11y); nâng `react-router-dom` 6.30.6 → 7.18.7 (`npm audit --omit=dev` = 0).
- **US-040:** PARTIAL — AC chính thức đã có test PASS, nhưng không có ảnh bàn giao thực tế trong repo/DB; không tạo bằng chứng giả.
- **US-120:** PARTIAL — AC V4 về kỹ thuật đã đạt, nhưng `ProductBacklog.xlsx` gán ID `US-120` cho story khác ("xem chi tiết từng loại xác minh của tin đăng (mới)", chưa triển khai) → cần Product Owner quyết định.
- **Kiểm thử:** server **301/301** (33 file), client 12/12, lint/typecheck/build PASS, Chrome CDP E2E Sprint 08 11/11, 09 11/11, 10 9/9, 11 9/9, 12 12/12, accessibility 34 lượt trang (desktop + 390px) 0 vấn đề.
- **Còn lại:** 19 cảnh báo `npm audit` ở devDependencies (vitest/vite/eslint, chỉ máy phát triển); Product Backlog `US-121..US-133` chưa phân Sprint, không triển khai.
## Pre-Defense Completion Checkpoint (2026-12-11 — Hướng tới bảo vệ 27/12/2026)

- **Tiến độ giữ trung thực:** **118 DONE / 2 PARTIAL (`US-040`, `US-120`) / 13 NOT STARTED (`US-121..US-133`)** trên tổng 133 US. Không tự đổi ID, không sửa Acceptance Criteria gốc, chưa triển khai `US-121..US-133`.
- **US-040 (Giữ `PARTIAL` chờ ảnh thực tế):**
  - AC gốc (`Cảnh báo thiếu giá/diện tích/ảnh; không phát hành bài đồng bộ thiếu trường bắt buộc`) đã PASS đầy đủ.
  - Đã hoàn thiện 3 điểm công cụ thực tế: (1) cho phép sửa `Diện tích (m²)` của phòng đã tạo khi thiếu diện tích (và gắn `needsUpdate` nếu phòng đã có tin đăng), (2) công cụ chọn ảnh giải mã trên trình duyệt để xác minh định dạng JPEG/PNG/WebP ≤ 2 MB, hiển thị kích thước `W×H px`, gắn nhãn `Ảnh bìa (#1)` và hộp thoại `Xem rõ` toàn ảnh, (3) đồng bộ trực tiếp ảnh `RoomPhoto` lên tin đăng qua `/api/v1/posts/room-photos/:photoId` (chặn khách vãng lai `404` khi chưa đăng công khai hoặc khi phòng bị ẩn) kèm dải ảnh xem trước trong hộp thoại Đăng tin 1 chạm.
  - Bằng chứng còn thiếu để chốt `DONE`: ít nhất 1 ảnh chụp phòng / hiện trạng bàn giao thực tế do Chủ trọ cung cấp tải vào bộ dữ liệu demo (tuyệt đối không dùng ảnh giả/ảnh sinh tự động).
- **Xung đột US-120 (Giữ `PARTIAL` chờ Product Owner quyết định):**
  - `Sprint_Backlog_PropTech_120_US_V4.xlsx` (sinh từ `Product_Backlog_V3`): `US-120` là *"hồ sơ demo, hiệu năng và bảo mật trước bảo vệ"* — về mặt kỹ thuật đã đạt đầy đủ.
  - `ProductBacklog.xlsx` (bản mở rộng 133 US đưa vào từ commit `001df7b`): dòng 121 ghi đè `US-120` thành *"Là Người tìm trọ, tôi muốn xem chi tiết từng loại xác minh của tin đăng( mới)"* (chưa triển khai).
  - Đã ghi 2 phương án hợp nhất backlog (Phương án A: giữ `US-001..120` theo V4, tách story xác minh thành `US-134`; Phương án B: giữ `US-120` theo `ProductBacklog.xlsx`, chuyển hồ sơ demo sang `US-134`/`US-132`) để Product Owner phê duyệt.
- **UI Product Polish:** Đã gỡ bỏ toàn bộ nhãn `Sprint xx`, `US-xxx`, `Planned`, `Đang phát triển`, `MySQL`, `DECIMAL`, `JWT`, `Đồ án` khỏi giao diện người dùng (Home, MegaMenu, FindRooms, Login/Signup, Dashboard cho mọi vai trò, Sidebar, Footer, OneClickSyncModal, CtvPartnershipsTab, OwnerRoomsPage, ChatPage, InvoicesPage). Toàn bộ thông tin quản lý giữ nguyên trong tài liệu `docs/`.
- **Phân loại `US-121..US-133`:** Đã cập nhật phân loại (2 mục Bắt buộc trước bảo vệ là `US-132`, `US-133`; 5 US Nên làm nếu còn thời gian: `US-123, 124, 127, 129, 130`; 6 US Định hướng phát triển sau bảo vệ: `US-121, 122, 125, 126, 128, 131`), dependencies và ước lượng giờ công vào sheet `Next sprint` của `TROMATE_SPRINT_REPORT.xlsx`.
## Advanced Product Development — Phase 1: TrueRent & Transparent Costs (2026-12-11)

- **Quyết định Product Owner đã áp dụng:**
  1. Hợp nhất xung đột `US-120` theo **Phương án A**: giữ nguyên lịch sử 120 US của `Sprint_Backlog_PropTech_120_US_V4.xlsx` (`US-120` hồ sơ demo/hiệu năng/bảo mật đạt đủ tiêu chí → `DONE`), ánh xạ story xác minh trùng mã ở dòng 121 `ProductBacklog.xlsx` sang **`US-134`** (`NOT STARTED`, thuộc Phase 2 Trust Passport) mà vẫn bảo toàn nguyên vẹn hai file Excel gốc.
  2. Giữ **`US-040 = PARTIAL`** cho đến khi có ảnh hiện trạng/bàn giao thực tế (không tạo bằng chứng giả).
- **5 US Phase 1 hoàn thành (`DONE`):**
  - **`US-123`:** Bảng tính chi phí dự kiến TrueRent theo mức điện (`kWh`), nước (`m³` hoặc `đầu người`), số người ở (kèm 3 mức dùng mẫu & giả định tạm tính cho khoản chủ trọ chưa công bố), tính bằng `Prisma.Decimal` (`ROUND_HALF_UP` từng dòng, không chạm hóa đơn/thanh toán, không lộ dữ liệu riêng tư).
  - **`US-124`:** Hiển thị song song **Chi phí định kỳ hàng tháng** và **Tổng tiền cần chuẩn bị tháng đầu** (gồm tiền đặt cọc ban đầu), kèm công thức, nguồn dữ liệu từng dòng, giải thích giả định và cảnh báo rõ *không phải hóa đơn thanh toán thực tế* trên cả `PostDetailPage` và `HomePage`.
  - **`US-127`:** Đồng bộ nguyên tử hai chiều Hợp đồng ↔ Bài đăng: kích hoạt hợp đồng tự chuyển mọi bài `PUBLISHED` liên kết phòng (chủ trọ + CTV `ListingRoomLink`) sang `RENTED`, thông báo CTV, gắn cờ `DRAFT` và chặn xuất bản khi còn hợp đồng `ACTIVE`; kết thúc hợp đồng gắn cờ `needsUpdate` và thông báo chủ trọ xem trước để mở lại (`US-096`); hiển thị banner đồng bộ hợp đồng trực tiếp trên `PostDetailPage`.
  - **`US-129`:** Checklist an toàn 6 bước trước khi đặt cọc (RentSafe) trên `PostDetailPage`, lưu tiến độ theo từng bài đăng, tự động đánh dấu mục cần lưu ý khi bài đăng còn thiếu thông tin chi phí/điều khoản.
  - **`US-130`:** Kiểm toán minh bạch 8 hạng mục chi phí & điều khoản thuê, liệt kê rõ các mục chưa được cung cấp kèm tác động, câu hỏi gợi ý, nút **Sao chép câu hỏi** và **Nhắn tin hỏi người đăng ngay**.
- **Kiểm thử & Tiến độ tổng:** Migration không phá hủy #28 (`20261211161500_phase1_truerent_terms`), server **305/305 PASS** (34 file, DB test `3307`), client **13/13 PASS**, `lint`/`typecheck`/`build` PASS, Chrome CDP Phase 1 E2E **12/12 PASS** (Desktop + Mobile `390px`). Tiến độ: **124 DONE / 1 PARTIAL (`US-040`) / 9 NOT STARTED (`US-121, 122, 125, 126, 128, 131, 132, 133, 134`)**. Chưa bắt đầu Phase 2.

## Premium Marketplace Redesign + 300 HCMC Demo Data (2026-12-11)

- **Thiết kế & Tham chiếu (Phase A–C):**
  - Kết hợp ngôn ngữ thiết kế riêng của TrọMate (Navy `#0F2942` + Cyan + Meta Astryx `@astryxdesign/core`) với các bố cục thực dụng kiểu Origin UI (`origin-space/ui-experiments`): trang chi tiết hai cột **70% nội dung chính / 30% thẻ người đăng cố định** (`sticky`), thư viện ảnh Bento + Lightbox phóng to điều hướng phím mũi tên/nút Trước–Sau, thanh chỉ số nhanh & bảng điều kiện thuê, dự toán **TrueRent**, bản đồ vị trí minh họa **Leaflet** (vòng tròn bảo vệ riêng tư ~200m), các nút thao tác thật (**Nhắn tin**, **Lưu tin**, **Chia sẻ**, **Thích**, **Báo cáo**), mục **Phòng trọ liên quan cùng khu vực**, **Gợi ý tin tương tự theo mức giá (±25%)** và thanh CTA cố định đáy màn hình di động.
  - Nâng cấp `/tim-phong` và `HomePage`: thẻ `ListingCard` đa ảnh (nút chuyển ảnh nhanh, chấm chỉ báo `1/N`, huy hiệu `DEMO`, trạng thái `Còn phòng`, mức cọc), lọc theo khu vực, giá, diện tích, loại phòng (`Phòng đơn`, `Phòng sinh viên`, `Phòng có gác`, `Studio`, `Căn hộ mini`, `Phòng ở ghép`), trạng thái phòng, tiện ích, sắp xếp giá tăng/giảm, chuyển đổi Lưới / Danh sách / Bản đồ Split-View, phân trang theo số trang và danh bạ **Khám phá phòng trọ theo khu vực TP.HCM** bao phủ **22 khu vực** (16 quận nội thành cũ + **TP Thủ Đức** [Quận 2, Quận 9, Thủ Đức cũ] + 5 huyện ngoại thành) song song với tên **phường/xã hành chính 2025–2026**.
- **Hệ thống 300 phòng & tin đăng mẫu toàn TP.HCM (Phase D):**
  - Migration không phá hủy #29 (`20261211170000_demo_mode_flag`: bổ sung cờ `is_demo` trên `house` và `post`).
  - Seed idempotent (`npm run demo:seed`): tạo đúng **6 tài khoản chủ nhà mẫu cô lập** (`@demo.tromate.local`, không số điện thoại thật), **54 khu nhà mẫu**, **300 phòng `AVAILABLE`** và **300 bài đăng `FOR_RENT`** gắn nhãn `[DEMO]` trải đều 22 khu vực TP.HCM (`1.000.000 – 12.000.000 VND/tháng`, `Decimal`), dùng 8 ảnh nội thất/kiến trúc hợp pháp nội bộ (`/images/*.jpg`), cấu hình sẵn đơn giá điện/nước & phí dịch vụ để dự toán TrueRent chạy thật, **`0` hợp đồng / `0` hóa đơn / `0` thanh toán giả**, **`0` xác minh admin giả** (`moderatedBy = null`), không chạm dữ liệu thật và không trộn vào danh sách phòng đăng tin của chủ trọ thật.
  - **Cách bật/tắt & dọn dữ liệu mẫu:**
    - Tắt hiển thị tức thì (không cần xóa DB): đặt `ENABLE_DEMO_DATA=false` trong `.env` (trên `NODE_ENV=production`, hệ thống **mặc định tự động tắt** `ENABLE_DEMO_DATA` nếu không khai báo).
    - Kiểm tra trạng thái dữ liệu mẫu: `npm run demo:status`
    - Tạo/đồng bộ lại 300 phòng mẫu (idempotent): `npm run demo:seed`
    - Xóa sạch **chỉ** dữ liệu mẫu `[DEMO]` (giữ nguyên 100% dữ liệu thật): `npm run demo:clean`
- **Kiểm thử & Tiến độ Backlog (Phase E–F):**
  - Server Vitest: **310/310 PASS** (35 file trên MySQL test cô lập `3307`, gồm bộ test mới `marketplaceDemoAndRedesign.test.ts` 5/5). Client Vitest: **13/13 PASS**. `lint` (`0` errors), `typecheck`, `build` PASS. Chrome CDP Browser E2E: **12/12 PASS** (Desktop `1440×900` & Mobile `390×844`, `0` tràn ngang, `0` lỗi JS/network).
  - Giữ nguyên số lượng User Story chính thức (**124 DONE / 1 PARTIAL (`US-040`) / 9 NOT STARTED** — không tự ý đánh dấu thêm US `DONE`).

## Automated Rental Listing Discovery & Moderation Pipeline (2026-12-11)

- **Khảo sát Nguồn Dữ liệu & Tuân thủ Pháp lý (`docs/LISTING_DISCOVERY_SOURCES.md`):**
  - Đã kiểm tra thực tế điều khoản sử dụng và `robots.txt` trên **6 nguồn**:
    - **Được phép sử dụng:** **OpenStreetMap (Overpass & Nominatim API — giấy phép dữ liệu mở ODbL 1.0)** có ghi nguồn `© OpenStreetMap contributors (ODbL 1.0)` và **Nguồn Đối tác / Chủ nhà cấp phép văn bản** (`OWNER_CONSENT_GRANTED`).
    - **Không cho phép thu thập tự động / tái xuất bản:** `Phongtro123.com`, `NhaTot.com / Chợ Tốt`, `Batdongsan.com.vn`, `Mogi.vn` (điều khoản cấm sao chép ảnh/mô tả/SĐT hoặc `robots.txt` cấm đường dẫn `/Property/`, `/api/`, `/*price=`, lớp chống bot Cloudflare). Hệ thống khóa quét tự động; nếu quản trị viên nhập URL đối chiếu thì chỉ lưu URL tham khảo & địa bàn (`METADATA_REFERENCE_ONLY` / `PROHIBITED`) và chặn cứng chuyển sang `APPROVED` / `PUBLISHED`.
- **Kiến trúc Pipeline & Giao diện Quản trị (`/admin/listing-imports`):**
  - Migration không phá hủy #30 (`20261211174000_add_listing_import_pipeline`: bảng `listing_import` tách biệt hoàn toàn với 300 tin `DEMO` và dữ liệu chính chủ).
  - Đầy đủ các trường: `sourceUrl`, `sourceName`, `externalListingId`, `title`, `districtWard`, `price`, `area`, `amenities`, `collectedAt`, `lastCheckedAt`, `reusePermission`, `verificationStatus`, `importStatus` kèm mã chống trùng `dedupeFingerprint`.
  - Chống nhập trùng 3 lớp (`sourceUrl` chuẩn hóa bỏ tham số tracking, cặp `sourceName + externalListingId`, và fingerprint thuộc tính); tự động lọc bỏ số điện thoại, email, liên kết cá nhân, ảnh và văn bản mô tả dài.
  - Quy trình 5 bước tuần tự bắt buộc chỉ dành cho `ADMIN`: `DISCOVERED → PENDING_PERMISSION → PENDING_VERIFICATION → APPROVED → PUBLISHED` (hoặc `REJECTED`), không tạo tài khoản chủ trọ giả mạo, không gắn nhãn xác minh ảo và không tự động xuất bản.
- **Thử nghiệm lô nhỏ & Kiểm thử:**
  - Thử nghiệm lô nhỏ an toàn: nhập hợp lệ `2` bản ghi dữ liệu mở `OpenStreetMap (ODbL 1.0)` (đã chuyển sang `PENDING_VERIFICATION` chờ xác minh giá & tình trạng phòng, `0` tự động xuất bản) và `1` bản ghi URL tham khảo nguồn hạn chế (`METADATA_REFERENCE_ONLY`, khóa ở `DISCOVERED`); bảo toàn nguyên vẹn `300` tin `DEMO` và `3` khu nhà thật.
  - Server Vitest: **315/315 PASS** (36 file trên MySQL test `3307`, gồm `listingImports.test.ts` **5/5 PASS**). Client Vitest: **13/13 PASS**. `lint` (`0` errors), `typecheck`, `build` PASS. Chrome CDP Browser QA (`/admin/listing-imports` Desktop & Mobile `390px`): **7/7 PASS** (`0` tràn ngang, `0` lỗi JS/network).

## Viewing Appointments & House Announcements (2026-12-14)

- **Migration không phá hủy #31 (`20261214114500_add_appointments_and_announcements`):** Tạo bảng `viewing_appointment` và `house_announcement` trên cả `tromate_test` (`3307`) và `tromate` (`3306`).
- **Đặt & Duyệt Lịch Hẹn Xem Phòng (`ViewingAppointment`):**
  - Backend: `appointmentService.ts`, `appointmentRoutes.ts` (`/api/v1/appointments` — `GET / POST / PATCH /:id/status`), kiểm tra bài đăng công khai, chặn tự đặt lịch, validate thời gian tương lai & SĐT, chống trùng lịch `PENDING`, phân quyền chủ bài đăng xác nhận/từ chối kèm phản hồi (`ownerReply`) và người đặt hủy (`CANCELLED`), tự động gửi thông báo ứng dụng.
  - Frontend: `appointmentApi.ts`, Modal đặt lịch trên `PostDetailPage.tsx` và trang quản lý `/appointments` (`AppointmentsPage.tsx`).
- **Bảng Thông Báo Nội Quy Khu Trọ (`HouseAnnouncement`):**
  - Backend: `announcementService.ts`, `announcementRoutes.ts` (`/api/v1/announcements` — `GET / POST / PATCH /:id / DELETE /:id`), kiểm tra sở hữu khu trọ (`house.ownerId`), mức độ (`NORMAL` / `IMPORTANT` / `URGENT`), ghim tin ưu tiên lên đầu (`isPinned`), và giới hạn Khách thuê chỉ xem thông báo khu trọ có hợp đồng `ACTIVE` (`403` khi truy cập trái phép).
  - Frontend: `announcementApi.ts` và trang `/announcements` (`AnnouncementsPage.tsx`).
- **Kiểm thử:** `appointmentsAndAnnouncements.test.ts` **6/6 PASS** (tổng Server **321/321 PASS** trên 37 file), Client **13/13 PASS**, `lint`/`typecheck`/`build` PASS, Chrome CDP Browser E2E **7/7 PASS** (`0` lỗi JS/network).

## Complete Multi-Role Account Center (Checkpoints A–F — 2026-12-14)

- **Migration không phá hủy #32 (`20261214123000_account_center_support_and_post_fields`):** Bổ sung bảng `support_ticket` và các cột tùy chọn `video_url`, `contact_name`, `contact_phone` trên `post` (áp dụng sạch trên cả `tromate_test` `3307` và `tromate` `3306`; `contact_phone` chỉ trả về cho tác giả/ADMIN, không lộ công khai).
- **Unified Account Center Layout & Multi-Role Context (`LANDLORD`, `TENANT`, `SEEKER`, `COLLABORATOR`, `ADMIN`):**
  - Sidebar cố định Desktop + Slide-Over Drawer Mobile (`390px`, `0` tràn ngang), hiển thị Avatar, mã tài khoản, vai trò hiện tại, chuông thông báo chưa đọc, chuyển đổi nền Sáng/Tối thanh điều hướng, và bộ chuyển đổi ngữ cảnh đa vai trò xác thực trực tiếp qua `/api/v1/auth/me` & `/api/v1/account/summary?role=...` (`403` nếu chọn role chưa được cấp).
  - `GUEST` bị chặn khỏi toàn bộ route Account Center (`/login`); người dùng đăng nhập truy cập URL trái quyền nhận màn hình `403` rõ ràng kèm kiểm tra phân quyền độc lập ở từng API backend.
- **Các trang vận hành với dữ liệu MySQL thực tế:**
  - `/dashboard`: KPI thực tế và tác vụ nhanh riêng biệt cho từng vai trò + danh sách thông báo gần đây.
  - `/account/profile`: Cập nhật họ tên, ảnh đại diện, số điện thoại (kiểm tra trùng `409`), đổi mật khẩu xác thực `currentPassword` + ghi `AuditLog`, xem & thu hồi từng phiên đăng nhập hoặc đăng xuất mọi thiết bị (`US-014`, `US-019`).
  - `/account/post-new` & `/account/posts/:id/edit`: Wizard đăng tin 6 bước (`Khu vực → Thông tin → Hình ảnh → Video → Liên hệ → Xem trước`), hỗ trợ tải tệp ảnh thật / chọn ảnh nội bộ / liên kết phòng trống `AVAILABLE`, lưu nháp (`DRAFT`) và xuất bản tuân thủ kiểm duyệt hiện có (`US-081..084`, đồng bộ `COLLABORATOR` & `CTV`).
  - `/account/posts`: Tìm kiếm, lọc trạng thái/chuyên mục, thống kê tương tác thật (`likes`, `saves`, `comments`), ẩn/đóng/mở lại bài chính chủ và tab `Tin đã lưu`.
  - `/account/referrals`: Mã giới thiệu `referralCode`, sao chép liên kết giới thiệu, bộ lọc lịch sử lead, thống kê hoa hồng tách bạch `UNPAID` / `PENDING_CONFIRMATION` / `PAID` (không tự chuyển `UNPAID` thành `PAID`).
  - `/account/support`: FAQ theo nhóm nghiệp vụ, gửi phiếu hỗ trợ lưu MySQL và luồng Admin phản hồi/cập nhật trạng thái (`OPEN` → `IN_PROGRESS` → `RESOLVED`) kèm thông báo tự động.
  - `/admin/users` & `/admin/audit-logs`: Danh bạ người dùng, phân quyền đa vai trò (`US-015`), tạm khóa/mở tài khoản (chặn tự khóa chính mình) và tra cứu nhật ký Audit (`US-020`).
- **Đề xuất thay đổi phạm vi ngoài Product Backlog (Chế độ Prototype minh bạch — `ADR-021`):**
  - `/account/membership`: Đối chiếu rõ `Gói Tiêu Chuẩn TrọMate` (**Đang sử dụng thật — Miễn phí**) với 2 gói đề xuất mở rộng (**Prototype — Chờ Product Owner phê duyệt biểu phí, khóa mua gói giả lập**).
  - `/account/wallet`: Giao diện nguyên mẫu Ví dịch vụ đăng tin gắn nhãn `DEMO / PROTOTYPE`, khóa nạp/rút tiền thật, không hiển thị cổng thanh toán chưa tích hợp như đang hoạt động, và tách biệt rõ với **Thanh toán tiền thuê nhà VietQR (`/payments`)**.
- **Kiểm thử tổng thể:** Server **326/326 PASS** (38 file trên DB `3307`, gồm `accountCenter.test.ts` **5/5 PASS**), Client **13/13 PASS**, `lint` (`0` errors) / `typecheck` / `build` PASS, Chrome CDP Multi-Role E2E **14/14 PASS** (Desktop `1440×940` & Mobile `390×844`, `0` lỗi JS/network). Giữ nguyên số lượng US chính thức (**124 DONE / 1 PARTIAL (`US-040`) / 9 NOT STARTED**).

## Fix Marketplace Post Publish Error & ADMIN/CTV Posting RBAC (2026-12-14)

- **Nguyên nhân gốc & Migration #33 (`20261214132500_widen_post_photo_url_mediumtext`):**
  - Cột `post_photo.url` trước đây dùng MySQL `TEXT` (tối đa `65.535 bytes` ≈ `48 KB`), trong khi Wizard Bước 3 cho phép tải ảnh base64 tới `1,45 MB`, dẫn tới lỗi tràn cột Prisma `P2000` bị bọc thành `HTTP 500 INTERNAL_ERROR ("Lỗi xử lý bài đăng Marketplace")`. Đã nâng `post_photo.url` lên `MEDIUMTEXT` (`16 MB`) không phá hủy trên cả `tromate_test` (`3307`) và `tromate` (`3306`), đồng thời bổ sung kiểm tra giới hạn số (`DECIMAL(12,2)` / `DECIMAL(8,2)` → `422 VALUE_OUT_OF_RANGE`) và ánh xạ mã lỗi `400 / 401 / 403 / 409 / 422 / 500` rõ ràng.
- **Siết chặt phân quyền đăng tin theo `BUSINESS_RULES.md` (§2 & §5):**
  - Tài khoản thuần `ADMIN` không được tạo tin đăng (`403 ADMIN_CANNOT_CREATE_POST`), ẩn nút `+ Đăng tin` trên Header/Sidebar/Dashboard và hiển thị màn hình hướng dẫn sử dụng vai trò `LANDLORD` / `COLLABORATOR` tại `/account/post-new`.
  - Tài khoản đa vai trò (`ADMIN + LANDLORD/COLLABORATOR`) bắt buộc chuyển sang ngữ cảnh `LANDLORD` hoặc `COLLABORATOR` trước khi đăng tin (`403 ADMIN_CONTEXT_CANNOT_POST` nếu đang ở ngữ cảnh `ADMIN`) và tuyệt đối không dùng quyền `ADMIN` để bỏ qua kiểm tra sở hữu khu trọ hoặc nguồn phòng `HouseCollaborator` (`ACTIVE` + `AVAILABLE` + không ẩn).
- **Ổn định luồng Wizard 6 bước:** Hiển thị lỗi inline ngay dưới từng trường nhập, giữ dữ liệu khi Quay lại/Tiếp tục, lưu nháp điều hướng sang `/account/posts/:id/edit?saved=draft` bền vững khi F5 tải lại trang, khóa chống bấm đúp hai chiều (`submitLockRef` + `inFlightCreateKeys` + guard chống trùng 30 giây `409 DUPLICATE_POST_SUBMISSION` + `publishPost` idempotent).
- **Kiểm thử:** `postPublishFix.test.ts` **5/5 PASS**, toàn bộ Server **331/331 PASS** tại Checkpoint A (`590d196`), nâng giới hạn JSON body lên `16MB` (`413 PAYLOAD_TOO_LARGE` nếu vượt ngưỡng), kiểm tra biên tọa độ (`400 INVALID_COORDINATES`) và tự tạo `ListingRoomLink`.

## Phase 2 — Trust Passport, TrueRent Comparison & Social Bridge (Checkpoints A–E — 2026-12-14)

- **Checkpoint B — Trust Passport & Vacancy Evidence (`US-121`, `US-122`, `US-126`, `US-128`, `US-134` — commit `295fdc4`):**
  - **Migration không phá hủy #34 (`20261214170000_add_trust_passport_and_vacancy_evidence`):** Thêm `status_confirmed_at`, `status_confirmed_source` trên `post` và tạo bảng `post_verification`, `post_status_confirmation` trên cả `tromate_test` (`3307`) và `tromate` (`3306`).
  - **`US-134` & `US-121`:** Hồ sơ xác minh 4 hạng mục (`OWNER_IDENTITY`, `PROPERTY_ADDRESS`, `PRICE_TRANSPARENCY`, `PHOTO_AUTHENTICITY`) trên `PostDetailPage`, bộ lọc `verifiedOnly=true` trên `/tim-phong` và không gian quản trị `/admin/trust-passport`. Admin ghi nhận loại bằng chứng, tóm tắt công khai, mã đối chiếu nội bộ (`evidenceRef` chỉ Admin thấy), người kiểm tra và thời hạn hiệu lực kèm `AuditLog` (`POST_VERIFICATION_GRANTED`); chặn cứng non-Admin (`403`) và chặn cấp xác minh cho 300 tin mẫu `DEMO` (`400 DEMO_POST_CANNOT_VERIFY`). Tuyệt đối không hiển thị nhãn `Đã xác minh` khi chưa có bằng chứng hợp lệ.
  - **`US-122`:** Tự động chuyển nhãn quá hạn sang `EXPIRED` ngay khi đọc/duyệt; tự động thu hồi (`REVOKED`) hạng mục tương ứng khi người đăng sửa giá/cọc/kỳ hạn (`PRICE_TRANSPARENCY`), địa chỉ/tọa độ (`PROPERTY_ADDRESS`), hình ảnh (`PHOTO_AUTHENTICITY`), hoặc khi bài bị ẩn vi phạm / phòng không còn trống / CTV hết quyền; hỗ trợ Admin thu hồi thủ công bắt buộc lý do + `AuditLog` + thông báo tác giả.
  - **`US-126` & `US-128`:** Hiển thị nguồn và thời điểm xác nhận tình trạng phòng trên `ListingCard` và `PostDetailPage`; cho phép Chủ trọ/CTV được cấp quyền làm mới xác nhận phòng trống (`POST /api/v1/posts/:id/confirm-availability`); tự động hiện cảnh báo nổi bật khi quá ngưỡng `14` ngày hoặc `needsUpdate = true` kèm gửi thông báo chống trùng lặp (`POST_CONFIRMATION_STALE`) cho người đã lưu tin và tác giả.
- **Checkpoint C — So sánh chi phí TrueRent tối đa 3 phòng (`US-125` — commit `e47c5dc`):**
  - API `POST /api/v1/posts/truerent/compare` tái sử dụng nguyên vẹn hàm tính `Prisma.Decimal` `estimatePostTrueRent` (không sửa công thức đã nghiệm thu), đối chiếu song song tối đa 3 phòng `FOR_RENT` trên cùng mức điện (`kWh`), nước (`m³`), số người ở: tiền thuê, điện, nước, phí dịch vụ, tiền cọc, tổng định kỳ, tổng tháng đầu, điều kiện thuê và khoản chưa công bố (không trao huy hiệu *Tháng đầu thấp nhất* cho tin giấu tiền cọc `UNDISCLOSED`).
  - Khay nổi `TrueRentCompareTray` + nút `+ So sánh` trên `ListingCard` và `PostDetailPage`, cảnh báo rõ khi người dùng chọn phòng thứ 4.
- **Checkpoint D — Social Bridge chia sẻ minh bạch (`US-131` — commit `df1f23c`):**
  - API `GET /api/v1/posts/:id/share-kit` & `/og-card` + hộp thoại `SocialShareModal` trên `PostDetailPage` và `/account/posts`: sao chép liên kết trực tiếp (bảo toàn `referralCode`), 3 mẫu nội dung chia sẻ chi phí TrueRent có thể chỉnh sửa, nút chia sẻ qua hộp thoại chính thức của **Facebook** và **Zalo / Web Share** (không dùng API lậu, không tự đăng bài trái phép, không lộ SĐT/email/STK riêng tư).
- **Checkpoint E — Hồi quy toàn hệ thống 5 vai trò & Đồng bộ 3 file Excel (`2026-12-14`):**
  - Đồng bộ nhất quán `docs/ProductBacklog.xlsx`, `docs/Sprint_Backlog_PropTech_120_US_V4.xlsx` và `docs/TROMATE_SPRINT_REPORT.xlsx`: **131 DONE / 1 PARTIAL (`US-040`) / 2 NOT STARTED (`US-132`, `US-133`)**.
  - Kiểm thử tổng thể: Server Vitest **338/338 PASS** (42 file trên DB `3307`), Client Vitest **13/13 PASS**, `lint` (`0` errors) / `typecheck` / `build` PASS, Chrome CDP 5-Role Full Regression E2E **11/11 PASS** (`1440×940` Desktop & `390×844` Mobile, `0` lỗi JS/HTTP 500).

## US-132 — Hoàn thành Báo cáo Đồ án chuyên ngành TrọMate (2026-12-14)

- **Trạng thái:** **`US-132 = DONE`** (giữ nguyên **`US-040 = PARTIAL`** chờ ảnh bàn giao thực tế và **`US-133 = NOT STARTED`** chờ biên nhận nộp báo cáo chính thức — tổng cộng **132/134 US DONE = 98,5%**).
- **Bộ 5 đầu ra bắt buộc tại `docs/` (kèm thư mục ảnh nguồn `docs/report_assets/`):**
  1. `docs/Bao_Cao_Do_An_TroMate.docx`: Quyển báo cáo đồ án học thuật hoàn chỉnh gồm 6 chương + Phụ lục Tài liệu tham khảo (`19.418` từ, 31 bảng/khung học thuật, 23 hình ảnh nhúng trực tiếp, định dạng chuẩn A4 Times New Roman 13pt, Mục lục tự động Word `TOC`), đối chiếu 100% mã nguồn thực tế (`195` tệp TS/TSX, `53.164` dòng lệnh) và `49` bảng MySQL 8.4 (`34` migrations). Đánh dấu minh bạch 4 trường hành chính cần điền trước khi in (Tên Trường, MSSV/Lớp, Học vị GVHD, Quy định bìa riêng của Khoa nếu có).
  2. `docs/So_Do_Kien_Truc.png`: Sơ đồ kiến trúc tổng thể Modular Monolith Monorepo độ phân giải cao (`2x`).
  3. `docs/ERD_TroMate.png` & cập nhật `docs/architecture/ERD_AS_BUILT.md`: Sơ đồ thực thể quan hệ đầy đủ 49 bảng nghiệp vụ qua 6 miền dữ liệu sau 34 Prisma migrations.
  4. `docs/DANH_MUC_HINH_ANH.md`: Danh mục chi tiết 23 hình minh họa (4 sơ đồ kỹ thuật + 19 ảnh chụp màn hình thật từ hệ thống đang chạy).
  5. `docs/TAI_LIEU_THAM_KHAO.md`: Danh mục 20 chuẩn kỹ thuật, tài liệu kiến trúc và bảng phiên bản thư viện thực tế từ `package.json`.



