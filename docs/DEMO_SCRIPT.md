# TrọMate — Kịch bản demo bảo vệ (US-120)

Thời lượng: ~12 phút. Mỗi bước nêu **vai trò**, **thao tác** và **kết quả mong đợi**. Các luồng chính đã được kiểm thử tự động theo từng Sprint (xem `docs/TEST_EVIDENCE.md`); buổi diễn tập trước bảo vệ chạy lại bộ Chrome CDP E2E của Sprint 09–12 trên stack cô lập (kết quả ghi trong TEST_EVIDENCE).

## 0. Chuẩn bị (trước giờ demo)

```powershell
# 1) MySQL phát triển/demo chạy ở 3306, test cô lập ở 3307
# 2) Backend + Frontend
npm run dev --workspace=server     # http://localhost:3001
npm run dev --workspace=client     # http://localhost:5173
# 3) Sao lưu có kiểm chứng
powershell -ExecutionPolicy Bypass -File scripts\backup-restore-verify.ps1
```

Tài khoản demo: tạo qua `/signup` các vai trò **Chủ trọ**, **Khách thuê**, **Người tìm trọ**; 1 tài khoản **ADMIN** (gán vai trò trực tiếp trong DB: `UPDATE user SET roles='ADMIN' WHERE email=...`).

## 1. Luồng P0 chủ trọ (4 phút)

| # | Vai trò | Thao tác | Kết quả mong đợi |
|---|---|---|---|
| 1 | Chủ trọ | `/houses` → Thêm khu trọ → nhập ngân hàng | Khu trọ xuất hiện, lưu MySQL |
| 2 | Chủ trọ | Quản lý phòng → thêm phòng, 1 ảnh, giá, diện tích | Sơ đồ phòng `AVAILABLE`, không còn cảnh báo thiếu dữ liệu |
| 3 | Chủ trọ | **Đăng tin 1 chạm** → xem trước → Xuất bản | Tin hiện ngay ở `/tim-phong`, không lộ CCCD/hợp đồng |
| 4 | Chủ trọ | `/contracts` → tạo hợp đồng nháp → kích hoạt | Phòng `OCCUPIED`, tin tự chuyển `RENTED` |
| 5 | Chủ trọ | `/invoices` → xem trước → tạo → phát hành | Hóa đơn `ISSUED` bất biến; tạo trùng kỳ bị chặn |
| 6 | Khách thuê | `/invoices` → Thanh toán VietQR → báo chuyển khoản | Chỉ `PENDING_VERIFICATION`, **không tự `PAID`** |
| 7 | Chủ trọ | `/payments` → Xác nhận | `PARTIALLY_PAID`/`PAID` đúng số tiền, ghi audit |

## 2. Marketplace, bản đồ & chat (3 phút)

| # | Vai trò | Thao tác | Kết quả mong đợi |
|---|---|---|---|
| 8 | Khách | `/tim-phong` → chọn tâm "Quận 7", bán kính 5 km, tiện ích | Danh sách + ghim giá đồng bộ, khoảng cách `km`, vị trí đã làm mờ |
| 9 | Người tìm trọ | Mở tin → **Nhắn tin với người đăng** | Hội thoại gắn tin, chat realtime |
| 10 | Chủ trọ | `/chat` | Thấy `Chưa đọc`, đọc xong về 0; **Chặn** spam → không gửi được tin mới |

## 3. Kiểm duyệt & bảo trì (3 phút)

| # | Vai trò | Thao tác | Kết quả mong đợi |
|---|---|---|---|
| 11 | Người dùng | Mở tin → Báo cáo (lý do, mức độ, chi tiết) | Ghi nhận; gửi lặp bị chặn |
| 12 | ADMIN | `/admin/moderation` → Nhận xử lý → **Ẩn bài** (lý do bắt buộc) | Tin biến mất khỏi feed, có nhật ký |
| 13 | Chủ tin | `/notifications` | Thấy lý do + link hướng dẫn, **không lộ người báo cáo** |
| 14 | Khách thuê | `/maintenance` → Gửi yêu cầu bảo trì (mô tả + ảnh) | Ticket `OPEN` gắn hợp đồng đang hiệu lực |
| 15 | Chủ trọ | `/maintenance` → Bắt đầu xử lý → Đã xử lý | `IN_PROGRESS` → `RESOLVED`, ghi người xử lý |

## 4. Câu hỏi thường gặp & điểm cần nhắc

- Vì sao `DECIMAL` thay vì `FLOAT`? Tránh sai số nhị phân; làm tròn half-up từng dòng, tổng = tổng các dòng đã làm tròn.
- Vì sao tạo VietQR không tự `PAID`? VietQR chỉ là hướng dẫn chuyển khoản; xác nhận do chủ trọ đối soát thực tế.
- Vì sao hóa đơn đã phát hành không sửa? Bất biến để đối soát; sai thì `VOID` + hóa đơn thay thế.
- Tọa độ bản đồ công khai được làm mờ ~180 m để bảo vệ chủ nhà.

## 5. Hồ sơ kèm theo

README · [SRS](SRS.md) · [ERD gốc](architecture/ERD.md) · [ERD as-built](architecture/ERD_AS_BUILT.md) · [Test evidence](TEST_EVIDENCE.md) · [Sao lưu/phục hồi](BACKUP_RESTORE.md) · [Báo cáo Sprint](TROMATE_SPRINT_REPORT.xlsx)

## 6. Rủi ro đã biết (trung thực với hội đồng)

- `npm audit --omit=dev`: 4 cảnh báo *high* + 1 *moderate* ở **phụ thuộc client** (`react-router` open-redirect/SSR deserialize, `ws` DoS qua `socket.io-client`). Bản vá yêu cầu nâng major (`react-router` 7) nên chưa áp dụng để không phá luồng đã nghiệm thu; không ảnh hưởng chức năng demo cục bộ.
- Bundle client ~1.3 MB chưa tách chunk (cảnh báo Vite).
- `US-040` giữ `PARTIAL` cho đến khi có bằng chứng ảnh bàn giao thực tế.
- 7 US Sprint 02 ở trạng thái `NEEDS REVIEW` (mâu thuẫn nguồn trạng thái giữa tài liệu và bằng chứng), cần đối chiếu lại trước khi tuyên bố hoàn thành.
