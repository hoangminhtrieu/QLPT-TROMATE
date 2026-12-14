# DANH MỤC HÌNH ẢNH MINH HỌA BÁO CÁO ĐỒ ÁN TRỌMATE

> Tài liệu này liệt kê đầy đủ **23 hình ảnh minh họa** (gồm **04 sơ đồ thiết kế kỹ thuật** và **19 ảnh chụp màn hình giao diện thực tế**) được nhúng trực tiếp vào báo cáo đồ án [Bao_Cao_Do_An_TroMate.docx](Bao_Cao_Do_An_TroMate.docx). Toàn bộ ảnh giao diện đều được chụp trực tiếp từ hệ thống TrọMate đang vận hành thực tế (`Frontend Vite http://localhost:5173` kết nối `Backend Express http://localhost:3001` và `MySQL 8.4`), không sử dụng mockup hay hình ảnh giả lập.

---

## Phần A — Sơ đồ kiến trúc, Use Case, Luồng nghiệp vụ và Cơ sở dữ liệu (Chương 3)

| Mã hình | Tên hình & Chú thích trong báo cáo | Đường dẫn tệp trong `docs/` | Chương / Mục | Nội dung kỹ thuật đối chiếu mã nguồn |
|---|---|---|---|---|
| **Hình 3.1** | Kiến trúc tổng thể hệ thống TrọMate theo mô hình Modular Monolith Monorepo (`client` – `server` – `shared`) | `docs/So_Do_Kien_Truc.png` | Chương 3 — Mục 3.1 | Đối chiếu 3 workspace npm, 36 trang React 19 + Meta Astryx, 24 nhóm route Express, 23 domain services, Socket.IO 4.8 và cặp MySQL 8.4 (`:3306` dev / `:3307` test cô lập). |
| **Hình 3.2** | Sơ đồ Use Case tổng quát hệ thống TrọMate (6 tác nhân và 6 gói chức năng bao phủ 134 User Stories) | `docs/report_assets/So_Do_Use_Case.png` | Chương 3 — Mục 3.2 | Phân tách rõ quyền hạn của `GUEST`, `SEEKER`, `TENANT`, `LANDLORD`, `COLLABORATOR (CTV)` và `ADMIN`; mọi tác vụ ghi đều kế thừa kiểm tra JWT Session Tombstone và Resource Ownership. |
| **Hình 3.3** | Sơ đồ luồng nghiệp vụ khép kín TrọMate: từ quản lý phòng trống, 1-Click Sync, Trust Passport, TrueRent đến hợp đồng, hóa đơn bất biến và đối soát VietQR | `docs/report_assets/So_Do_Luong_Nghiep_Vu.png` | Chương 3 — Mục 3.3 | Minh họa chuỗi 10 bước xuyên suốt 2 giai đoạn (Tiếp thị minh bạch Marketplace ↔ Lưu trú & Tài chính ERP) thực thi trong giao dịch nguyên tử Prisma Transaction. |
| **Hình 3.4** | Sơ đồ Thực thể Quan hệ (ERD As-Built) cơ sở dữ liệu TrọMate trên MySQL 8.4 (49 bảng nghiệp vụ sau 34 Prisma Migrations) | `docs/ERD_TroMate.png` | Chương 3 — Mục 3.4 | Thể hiện đầy đủ 49 bảng nghiệp vụ chia theo 6 miền dữ liệu, khóa chính (`PK`), khóa ngoại (`FK`), ràng buộc duy nhất (`UQ`) và các bất biến toàn vẹn trọng tâm. |

---

## Phần B — Ảnh chụp màn hình giao diện thực tế hệ thống TrọMate (Chương 4 & Chương 5)

| Mã hình | Tên hình & Chú thích trong báo cáo | Đường dẫn tệp trong `docs/` | Chương / Mục | User Stories / Phân hệ liên quan | Độ phân giải & Môi trường chụp |
|---|---|---|---|---|---|
| **Hình 4.1** | Giao diện Trang chủ TrọMate (`HomePage`) với thanh điều hướng Mega Menu, Hero tìm kiếm phòng và nhận diện Navy – Cyan trên nền Meta Astryx | `docs/report_assets/ui_01_homepage_hero.png` | Chương 4 — Mục 4.2.4 | `US-005`, `US-086`, Giao diện công khai Public Website | Desktop `1440×940` — Live `http://localhost:5173/` |
| **Hình 4.2** | Khu vực khám phá phòng trọ theo loại hình và bộ lọc khu vực TP.HCM (22 quận/huyện cũ, TP Thủ Đức và phường/xã hành chính 2025–2026) | `docs/report_assets/ui_02_marketplace_findrooms.png` | Chương 4 — Mục 4.2.4 | `US-086`, `US-087`, `US-088` | Desktop `1440×940` — Live `http://localhost:5173/` |
| **Hình 4.3** | Trang tìm phòng Marketplace (`/tim-phong`) chế độ Split-View kết hợp danh sách phòng và bản đồ tương tác Leaflet + OpenStreetMap | `docs/report_assets/ui_03_marketplace_splitmap.png` | Chương 4 — Mục 4.2.4 | `US-087`, `US-088`, `US-101`, `US-102`, `US-103` | Desktop `1440×940` — Live `http://localhost:5173/tim-phong?view=map` |
| **Hình 4.4** | Giao diện Đăng nhập (`/signin`) tích hợp kiểm tra định dạng, bảo vệ chống vét cạn mật khẩu (Rate Limit 429) và phiên JWT `httpOnly` | `docs/report_assets/ui_04_auth_signin.png` | Chương 4 — Mục 4.2.1 | `US-010`, `US-011`, `US-014`, `US-020` | Desktop `1440×940` — Live `http://localhost:5173/signin` |
| **Hình 4.5** | Trung tâm Tài khoản hợp nhất đa vai trò (`Unified Multi-Role Account Center`) ở ngữ cảnh Chủ trọ (`LANDLORD`) với số liệu KPI thời gian thực từ MySQL | `docs/report_assets/ui_05_landlord_dashboard.png` | Chương 4 — Mục 4.2.1 | `US-015`, `US-018`, `US-021..US-030`, `ADR-021` | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.6** | Hộp thoại `1-Click Sync` xem trước thông tin công khai và xuất bản tin đăng một chạm trực tiếp từ phòng trống hợp lệ (`Room AVAILABLE` → `Post PUBLISHED`) | `docs/report_assets/ui_06_one_click_sync_modal.png` | Chương 4 — Mục 4.2.5 | `US-091`, `US-092`, `US-093`, `US-094` | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.7** | Giao diện chi tiết Hóa đơn đã phát hành (`ISSUED`) đóng băng snapshot đơn giá/chỉ số bằng `Prisma.Decimal`, khóa chỉnh sửa trực tiếp và hỗ trợ `VOID` có lý do | `docs/report_assets/ui_07_immutable_invoice_issued.png` | Chương 4 — Mục 4.2.3 | `US-061..US-068` | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.8** | Hộp thoại thanh toán VietQR sinh mã QR động theo chuẩn EMVCo NAPAS 247 (kiểm tổng CRC-16) đúng số dư còn nợ và gửi yêu cầu đối soát thủ công | `docs/report_assets/ui_08_vietqr_emvco_modal.png` | Chương 4 — Mục 4.2.3 | `US-071`, `US-072`, `US-073`, `US-074`, `US-075` | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.9** | Bước 6/6 Xem trước và Xuất bản trong Wizard đăng tin 6 bước (`/account/post-new`) sau khi nâng cột ảnh `MEDIUMTEXT` 16MB và kiểm soát trùng lặp `409` | `docs/report_assets/ui_09_post_wizard_6steps.png` | Chương 4 — Mục 4.2.5 | `US-081..US-085`, `ADR-021` | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.10** | Bảng thông tin **Trust Passport** trên trang chi tiết tin đăng hiển thị 4 hạng mục xác minh có bằng chứng, thời điểm kiểm tra và nguồn xác nhận tình trạng phòng | `docs/report_assets/ui_10_trust_passport_detail.png` | Chương 4 — Mục 4.2.7 | `US-121`, `US-122`, `US-126`, `US-134` | Desktop `1440×940` — Chrome CDP E2E |
| **Hình 4.11** | Cảnh báo minh bạch **Vacancy Evidence** màu hổ phách trên tin đăng có thời gian xác nhận phòng trống vượt quá ngưỡng 14 ngày (`isStale = true`) | `docs/report_assets/ui_11_vacancy_stale_warning.png` | Chương 4 — Mục 4.2.7 | `US-128` | Desktop `1440×940` — Chrome CDP E2E |
| **Hình 4.12** | Khay và bảng **TrueRent Comparison** so sánh song song tối đa 3 phòng trọ theo chi phí định kỳ hằng tháng, tổng tiền cần chuẩn bị tháng đầu và điều khoản còn thiếu | `docs/report_assets/ui_12_truerent_compare_3rooms.png` | Chương 4 — Mục 4.2.6 | `US-123`, `US-124`, `US-125`, `US-127`, `US-129`, `US-130` | Desktop `1440×940` — Chrome CDP E2E |
| **Hình 4.13** | Hộp thoại **Social Bridge** tạo nội dung tóm tắt chi phí TrueRent để chia sẻ qua Facebook, Zalo hoặc sao chép liên kết an toàn (không tự đăng trái phép) | `docs/report_assets/ui_13_social_bridge_share.png` | Chương 4 — Mục 4.2.8 | `US-131` | Desktop `1440×940` — Chrome CDP E2E |
| **Hình 4.14** | Giao diện Nhắn tin thời gian thực (`/chat`) qua WebSocket `Socket.IO` gắn ngữ cảnh bài đăng giữa Người tìm trọ và Chủ trọ/CTV, hỗ trợ chặn spam | `docs/report_assets/ui_14_realtime_chat_socket.png` | Chương 4 — Mục 4.2.8 | `US-104`, `US-105`, `US-106`, `US-107` | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.15** | Chức năng Quản lý Lịch hẹn xem phòng (`/appointments`) cho phép Người tìm trọ đặt lịch hẹn thực tế và Chủ trọ xác nhận/phản hồi | `docs/report_assets/ui_15_viewing_appointments.png` | Chương 4 — Mục 4.2.8 | Mở rộng Marketplace (`ViewingAppointment`) | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.16** | Chức năng Bảng thông báo & Nội quy khu trọ (`/announcements`) hỗ trợ ghim thông báo khẩn và phân quyền hiển thị cho cư dân có hợp đồng `ACTIVE` | `docs/report_assets/ui_16_house_announcements.png` | Chương 4 — Mục 4.2.2 | Mở rộng ERP (`HouseAnnouncement`) | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.17** | Trang Quản trị **Trust Passport** (`/admin/trust-passport`) dành cho `ADMIN` đối chiếu hồ sơ, cấp mới hoặc thu hồi nhãn xác minh kèm nhật ký kiểm toán | `docs/report_assets/ui_17_admin_trust_passport.png` | Chương 4 — Mục 4.2.7 | `US-121`, `US-122`, `US-134` | Desktop `1440×940` — Chrome CDP E2E |
| **Hình 4.18** | Trang Quản trị Pipeline thu thập tin nguồn mở (`/admin/listing-imports`) kiểm soát 5 bước trạng thái bản quyền (`DISCOVERED` → `PUBLISHED`) tuân thủ `robots.txt` và ODbL | `docs/report_assets/ui_18_admin_listing_imports.png` | Chương 4 — Mục 4.2.8 | Pipeline Listing Discovery & Import | Desktop `1440×900` — Chrome CDP E2E |
| **Hình 4.19** | Kiểm thử giao diện Responsive trên thiết bị di động (`390×844`) hiển thị rõ nhãn Trust Passport, thanh công cụ chia sẻ Social Bridge và khay so sánh TrueRent | `docs/report_assets/ui_19_mobile_responsive_390px.png` | Chương 5 — Mục 5.3 | Kiểm thử đa thiết bị Mobile Viewport `390px` | Mobile `390×844` — Chrome CDP E2E |

---

## Quy ước kiểm chứng hình ảnh

1. **Tính xác thực 100%**: Tất cả 19 ảnh giao diện (`ui_01` đến `ui_19`) đều phản ánh đúng mã nguồn tại nhánh `main` và cơ sở dữ liệu MySQL 8.4 đã migrate đủ 34 migrations.
2. **Phân định rõ dữ liệu mẫu**: Các tin đăng minh họa độ phủ 22 khu vực TP.HCM trên Marketplace đều hiển thị huy hiệu vàng **`DEMO`** rõ ràng trên giao diện (cột `is_demo = true`), tách biệt hoàn toàn với tin đăng thực tế của chủ trọ và không có bất kỳ nhãn xác minh giả nào.
3. **Không ngụy tạo bằng chứng**: Tính năng ảnh biên bản bàn giao phòng (`US-040`) đang ở trạng thái `PARTIAL` do chờ bộ ảnh chụp bàn giao phòng thực tế từ chủ trọ, vì vậy báo cáo tuyệt đối không chèn ảnh giả lập để tuyên bố hoàn thành `US-040`.
