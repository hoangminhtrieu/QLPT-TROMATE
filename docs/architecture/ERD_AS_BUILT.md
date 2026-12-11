# TrọMate — ERD as-built (MySQL 8.4)

> Danh sách bảng thực tế sinh trực tiếp từ schema đã migrate (27 migrations). Thiết kế gốc: [ERD.md](ERD.md). Các điểm lệch so với thiết kế gốc được ghi trong [DECISIONS.md](../DECISIONS.md).

| Bảng | Số cột |
|---|---|
| `_prisma_migrations` | 8 |
| `audit_logs` | 9 |
| `chat_report` | 8 |
| `comment` | 8 |
| `contract` | 15 |
| `contract_alert_dismissal` | 2 |
| `contract_alert_setting` | 2 |
| `contract_deposit_entry` | 7 |
| `contract_identity_document` | 6 |
| `contract_occupant` | 2 |
| `contract_privacy_request` | 10 |
| `contract_renewal` | 6 |
| `conversation` | 7 |
| `house` | 11 |
| `house_collaborators` | 8 |
| `invoice_items` | 7 |
| `invoice_share_tokens` | 7 |
| `invoices` | 17 |
| `listing_room_link` | 5 |
| `maintenance_request` | 12 |
| `message` | 6 |
| `notification` | 9 |
| `payment_reminder_logs` | 6 |
| `payment_reminder_settings` | 5 |
| `payments` | 19 |
| `post` | 30 |
| `post_like` | 4 |
| `post_photo` | 5 |
| `post_report` | 11 |
| `referral_lead` | 17 |
| `reset_password_tokens` | 6 |
| `room` | 12 |
| `room_handover` | 5 |
| `room_photo` | 5 |
| `saved_post` | 4 |
| `service_fee` | 7 |
| `sessions` | 9 |
| `system_health` | 3 |
| `user` | 11 |
| `user_block` | 5 |
| `utility_adjustments` | 7 |
| `utility_meters` | 10 |
| `utility_rate` | 6 |
| `utility_readings` | 14 |

## Quan hệ chính

| Bảng | Cột | Tham chiếu |
|---|---|---|
| `comment` | `author_id` | `user.id` |
| `comment` | `parent_id` | `comment.id` |
| `comment` | `post_id` | `post.id` |
| `contract` | `handover_id` | `room_handover.id` |
| `contract` | `room_id` | `room.id` |
| `contract_alert_dismissal` | `contract_id` | `contract.id` |
| `contract_deposit_entry` | `contract_id` | `contract.id` |
| `contract_identity_document` | `contract_id` | `contract.id` |
| `contract_occupant` | `contract_id` | `contract.id` |
| `contract_privacy_request` | `contract_id` | `contract.id` |
| `contract_renewal` | `contract_id` | `contract.id` |
| `conversation` | `post_id` | `post.id` |
| `house_collaborators` | `house_id` | `house.id` |
| `house_collaborators` | `user_id` | `user.id` |
| `invoice_items` | `invoice_id` | `invoices.id` |
| `invoice_share_tokens` | `invoice_id` | `invoices.id` |
| `invoices` | `contract_id` | `contract.id` |
| `invoices` | `replaces_invoice_id` | `invoices.id` |
| `listing_room_link` | `post_id` | `post.id` |
| `listing_room_link` | `room_id` | `room.id` |
| `maintenance_request` | `contract_id` | `contract.id` |
| `message` | `conversation_id` | `conversation.id` |
| `payments` | `invoice_id` | `invoices.id` |
| `post` | `author_id` | `user.id` |
| `post` | `room_id` | `room.id` |
| `post_like` | `post_id` | `post.id` |
| `post_like` | `user_id` | `user.id` |
| `post_photo` | `post_id` | `post.id` |
| `post_report` | `post_id` | `post.id` |
| `post_report` | `reporter_id` | `user.id` |
| `referral_lead` | `post_id` | `post.id` |
| `reset_password_tokens` | `user_id` | `user.id` |
| `room` | `house_id` | `house.id` |
| `room_handover` | `room_id` | `room.id` |
| `room_photo` | `room_id` | `room.id` |
| `saved_post` | `post_id` | `post.id` |
| `saved_post` | `user_id` | `user.id` |
| `service_fee` | `house_id` | `house.id` |
| `sessions` | `user_id` | `user.id` |
| `utility_adjustments` | `room_id` | `room.id` |
| `utility_meters` | `house_id` | `house.id` |
| `utility_meters` | `room_id` | `room.id` |
| `utility_rate` | `house_id` | `house.id` |
| `utility_readings` | `meter_id` | `utility_meters.id` |

## Điểm lệch so với ERD thiết kế

- Tên bảng số nhiều cho nhóm tài chính (`invoices`, `payments`, `invoice_items`) và mô hình `Room` dùng `is_hidden`, `inventory` JSON, ảnh phòng lưu `room_photo` (MediumBlob).
- `Payment` dùng `bank_reference`, `submitted_by`, trạng thái `PENDING_VERIFICATION|CONFIRMED|REJECTED|REVERSED` và có bảng nhắc nợ `payment_reminder_*`.
- `Post` mở rộng: toạ độ + `blur_location`, `needs_update`, `referral_code`, `moderation_status`/`moderation_reason`; `post_photo` thay cho `room_photo` của bài đăng.
- Bổ sung bảng Sprint 10–12: `listing_room_link`, `referral_lead`, `conversation`, `message`, `user_block`, `chat_report`, `notification`, `maintenance_request`.

