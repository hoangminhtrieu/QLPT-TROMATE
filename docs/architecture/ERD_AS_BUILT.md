# TrọMate — ERD As-Built (MySQL 8.4)

> Danh sách đầy đủ 49 bảng nghiệp vụ (50 bảng vật lý tính cả `_prisma_migrations`) sinh trực tiếp từ `server/prisma/schema.prisma` sau **34 Prisma Migrations** không phá hủy dữ liệu. Thiết kế gốc: [ERD.md](ERD.md). Sơ đồ trực quan độ phân giải cao: [ERD_TroMate.png](../ERD_TroMate.png). Các điểm tiến hóa schema được ghi nhận trong [DECISIONS.md](../DECISIONS.md) (`ADR-017`, `ADR-021`).

| STT | Bảng vật lý MySQL | Model Prisma | Số cột | Phân hệ / Sprint triển khai |
|---|---|---|---|---|
| — | `_prisma_migrations` | — (Prisma System) | 8 | Quản lý lịch sử 34 migrations |
| 1 | `audit_logs` | `AuditLog` | 9 | E01–E02, E12: Nhật ký kiểm toán hệ thống |
| 2 | `chat_report` | `ChatReport` | 8 | E11: Báo cáo vi phạm hội thoại |
| 3 | `comment` | `Comment` | 8 | E11: Bình luận đa cấp trên bài đăng |
| 4 | `contract` | `Contract` | 15 | E05: Hợp đồng thuê phòng nguyên tử |
| 5 | `contract_alert_dismissal` | `ContractAlertDismissal` | 2 | E05: Ẩn cảnh báo hợp đồng sắp hết hạn |
| 6 | `contract_alert_setting` | `ContractAlertSetting` | 2 | E05: Cấu hình ngưỡng cảnh báo hết hạn (`US-050`) |
| 7 | `contract_deposit_entry` | `ContractDepositEntry` | 7 | E05: Sổ tiền cọc & hoàn cọc (`DECIMAL(12,2)`) |
| 8 | `contract_identity_document` | `ContractIdentityDocument` | 6 | E05: Ảnh CCCD mã hóa AES-256 (`MediumBlob`) |
| 9 | `contract_occupant` | `ContractOccupant` | 2 | E05: Danh sách cư dân ở cùng hợp đồng (`US-042`) |
| 10 | `contract_privacy_request` | `ContractPrivacyRequest` | 10 | E05: Yêu cầu xóa/lưu trữ dữ liệu CCCD khi kết thúc HĐ |
| 11 | `contract_renewal` | `ContractRenewal` | 6 | E05: Lịch sử gia hạn hợp đồng |
| 12 | `conversation` | `Conversation` | 7 | E11: Hội thoại gắn theo bài đăng (`post_id`, `seeker_id`, `owner_id`) |
| 13 | `house` | `House` | 11 | E03: Khu nhà trọ, cấu hình ngân hàng VietQR, nhãn `is_demo` |
| 14 | `house_announcement` | `HouseAnnouncement` | 9 | Mở rộng ERP: Bảng tin nội quy & thông báo khu trọ |
| 15 | `house_collaborators` | `HouseCollaborator` | 8 | E02, E10: Liên kết ủy quyền Cộng tác viên (`INVITED`/`ACTIVE`/`REVOKED`) |
| 16 | `invoice_items` | `InvoiceItem` | 7 | E07: Chi tiết dòng hóa đơn (`DECIMAL(12,2)`, làm tròn `ROUND_HALF_UP`) |
| 17 | `invoice_share_tokens` | `InvoiceShareToken` | 7 | E07: Mã băm SHA-256 chia sẻ hóa đơn có thời hạn |
| 18 | `invoices` | `Invoice` | 17 | E07: Hóa đơn bất biến sau `ISSUED`, hỗ trợ `VOID` + `replaces_invoice_id` |
| 19 | `listing_import` | `ListingImport` | 23 | Pipeline nguồn mở: 5 bước kiểm duyệt quyền tái sử dụng & chống trùng |
| 20 | `listing_room_link` | `ListingRoomLink` | 5 | E10: Liên kết Vacancy Evidence `Room ↔ Post` cho 1-Click Sync |
| 21 | `maintenance_request` | `MaintenanceRequest` | 12 | E12: Yêu cầu bảo trì/sửa chữa của khách thuê |
| 22 | `message` | `Message` | 6 | E11: Tin nhắn thời gian thực Socket.IO |
| 23 | `notification` | `Notification` | 9 | E11–E12 & Phase 2: Thông báo hệ thống & cảnh báo tin quá hạn 14 ngày |
| 24 | `payment_reminder_logs` | `PaymentReminderLog` | 6 | E08: Nhật ký nhắc nợ chống gửi trùng theo kỳ |
| 25 | `payment_reminder_settings` | `PaymentReminderSetting` | 5 | E08: Cấu hình nhắc thanh toán của chủ trọ |
| 26 | `payments` | `Payment` | 19 | E08: Giao dịch VietQR EMVCo & đối soát thủ công (`DECIMAL(12,2)`) |
| 27 | `post` | `Post` | 32 | E09–E11 & Phase 2: Tin đăng Marketplace, tọa độ, `status_confirmed_at/source` |
| 28 | `post_like` | `PostLike` | 4 | E11: Lượt yêu thích bài đăng |
| 29 | `post_photo` | `PostPhoto` | 5 | E09: Ảnh tin đăng (`MEDIUMTEXT` 16MB hỗ trợ Data URL & URL tĩnh) |
| 30 | `post_report` | `PostReport` | 11 | E11–E12: Báo cáo tin vi phạm / phòng đã cho thuê |
| 31 | `post_status_confirmation` | `PostStatusConfirmation` | 7 | Phase 2 (`US-126`, `US-128`): Nhật ký nguồn & thời điểm xác nhận tình trạng phòng |
| 32 | `post_verification` | `PostVerification` | 16 | Phase 2 (`US-121`, `US-122`, `US-134`): Bằng chứng Trust Passport 4 hạng mục |
| 33 | `referral_lead` | `ReferralLead` | 17 | E10: Khách hàng tiềm năng & đối soát hoa hồng CTV (`UNPAID`/`PAID`) |
| 34 | `reset_password_tokens` | `ResetPasswordToken` | 6 | E02: Token đặt lại mật khẩu một lần (SHA-256) |
| 35 | `room` | `Room` | 12 | E04: Phòng trọ (`AVAILABLE`/`OCCUPIED`/`MAINTENANCE`, `is_hidden`, `inventory`) |
| 36 | `room_handover` | `RoomHandover` | 5 | E04: Biên bản bàn giao tài sản phòng (`US-040`) |
| 37 | `room_photo` | `RoomPhoto` | 5 | E04: Ảnh gốc của phòng (`MediumBlob`) |
| 38 | `saved_post` | `SavedPost` | 4 | E11: Danh sách tin lưu cá nhân |
| 39 | `service_fee` | `ServiceFee` | 7 | E03, E07: Phí dịch vụ theo `ROOM`, `PERSON`, hoặc phân bổ đều `HOUSE` |
| 40 | `sessions` | `Session` | 9 | E02: Quản lý phiên đăng nhập & thu hồi tức thì (Session Tombstone `jti`) |
| 41 | `support_ticket` | `SupportTicket` | 12 | Account Center (`ADR-021`): Phiếu yêu cầu hỗ trợ kỹ thuật đa vai trò |
| 42 | `system_health` | `SystemHealth` | 3 | E01: Kiểm tra trạng thái kết nối MySQL (`/api/health`) |
| 43 | `user` | `User` | 11 | E02: Người dùng đa vai trò (`roles` CSV, `token_version`) |
| 44 | `user_block` | `UserBlock` | 5 | E11: Chặn người dùng gửi tin nhắn spam (`403`) |
| 45 | `utility_adjustments` | `UtilityAdjustment` | 7 | E06–E07: Khoản phụ phí / giảm trừ theo kỳ hóa đơn |
| 46 | `utility_meters` | `UtilityMeter` | 10 | E06: Đồng hồ điện/nước & chế độ tính tiền (`METERED` / `PER_PERSON`) |
| 47 | `utility_rate` | `UtilityRate` | 6 | E03, E06: Biểu giá điện/nước theo mốc ngày hiệu lực (`effective_from`) |
| 48 | `utility_readings` | `UtilityReading` | 14 | E06: Chốt chỉ số theo kỳ, cờ duyệt reset đồng hồ & cảnh báo bất thường |
| 49 | `viewing_appointment` | `ViewingAppointment` | 11 | Mở rộng Marketplace: Đặt lịch hẹn đi xem phòng trọ trực tiếp |

## Quan hệ khóa ngoại chính

| Bảng con | Cột khóa ngoại | Tham chiếu bảng cha | Quy tắc toàn vẹn |
|---|---|---|---|
| `sessions` | `user_id` | `user.id` | `ON DELETE CASCADE` |
| `reset_password_tokens` | `user_id` | `user.id` | `ON DELETE CASCADE` |
| `house_collaborators` | `house_id`, `user_id` | `house.id`, `user.id` | `UNIQUE(user_id, house_id)` |
| `room` | `house_id` | `house.id` | `UNIQUE(house_id, room_number)` |
| `room_photo`, `room_handover` | `room_id` | `room.id` | `ON DELETE CASCADE` |
| `utility_rate`, `service_fee` | `house_id` | `house.id` | `ON DELETE CASCADE` |
| `house_announcement` | `house_id`, `author_id` | `house.id`, `user.id` | `ON DELETE CASCADE` |
| `contract` | `room_id`, `handover_id` | `room.id`, `room_handover.id` | Chặn chồng ngày `ACTIVE` ở tầng Transaction |
| `contract_occupant`, `contract_renewal`, `contract_deposit_entry`, `contract_identity_document`, `contract_privacy_request`, `contract_alert_dismissal` | `contract_id` | `contract.id` | `ON DELETE CASCADE` |
| `utility_meters` | `house_id`, `room_id` | `house.id`, `room.id` | `UNIQUE(house_id, meter_code)` |
| `utility_readings` | `meter_id` | `utility_meters.id` | `UNIQUE(meter_id, period_month)` |
| `utility_adjustments` | `room_id` | `room.id` | Theo kỳ `period_month` |
| `invoices` | `contract_id`, `replaces_invoice_id` | `contract.id`, `invoices.id` | Functional unique index `invoices_one_effective_per_period` |
| `invoice_items`, `invoice_share_tokens`, `payments` | `invoice_id` | `invoices.id` | Khóa dòng `FOR UPDATE` khi đối soát thanh toán |
| `maintenance_request` | `contract_id` | `contract.id` | Kiểm tra quyền `tenant_id` / `house.owner_id` |
| `post` | `author_id`, `room_id` | `user.id`, `room.id` | Đồng bộ trạng thái phòng ↔ tin |
| `post_photo`, `post_like`, `saved_post`, `post_report`, `referral_lead` | `post_id` | `post.id` | `ON DELETE CASCADE` |
| `listing_room_link` | `room_id`, `post_id` | `room.id`, `post.id` | `UNIQUE(room_id, post_id)` |
| `post_verification` | `post_id`, `verified_by` | `post.id`, `user.id` | Tự động `REVOKED`/`EXPIRED` theo `US-122` |
| `post_status_confirmation` | `post_id` | `post.id` | Lưu vết 6 nguồn xác nhận (`US-126`, `US-128`) |
| `viewing_appointment` | `post_id`, `seeker_id` | `post.id`, `user.id` | Kiểm tra lịch hẹn tương lai & quyền phản hồi |
| `conversation` | `post_id` | `post.id` | `UNIQUE(post_id, seeker_id, owner_id)` |
| `message`, `chat_report` | `conversation_id` | `conversation.id` | `ON DELETE CASCADE` |
| `support_ticket` | `user_id` | `user.id` | Lưu ngữ cảnh vai trò `role_context` |

## Điểm tiến hóa so với ERD thiết kế ban đầu

1. **Chuẩn hóa độ chính xác tiền tệ (`ADR-014`, `ADR-015`)**: Mọi cột tiền tệ trong `invoices`, `invoice_items`, `payments`, `contract_deposit_entry`, `post` đều dùng `DECIMAL(12,2)` thay cho `FLOAT`, tính toán qua `Prisma.Decimal` làm tròn `ROUND_HALF_UP`.
2. **Bảo toàn bất biến hóa đơn (`US-066`)**: Bổ sung tự tham chiếu `replaces_invoice_id` và chỉ mục hàm MySQL 8.4 `invoices_one_effective_per_period` bảo đảm mỗi hợp đồng chỉ có tối đa 1 hóa đơn hiệu lực trên một kỳ thanh toán nhưng vẫn lưu đầy đủ lịch sử `VOID`.
3. **Mở rộng Marketplace, Pipeline nguồn mở & Account Center (`Migrations #28–#33`)**: Bổ sung `is_demo` tách biệt dữ liệu mẫu TP.HCM, `listing_import` cho quy trình 5 bước thu thập nguồn mở hợp lệ, `viewing_appointment`, `house_announcement`, `support_ticket`, và nâng `post_photo.url` lên `MEDIUMTEXT` (16MB).
4. **Trust Passport & Vacancy Evidence (`Migration #34`)**: Bổ sung `post_verification` (4 loại xác minh có bằng chứng, ngày hết hạn và lý do thu hồi), `post_status_confirmation` (nhật ký nguồn xác nhận tình trạng phòng), và hai cột truy xuất nhanh `status_confirmed_at` / `status_confirmed_source` trên bảng `post`.
