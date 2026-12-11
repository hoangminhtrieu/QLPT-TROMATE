# TrọMate — Hồ sơ Khảo sát Nguồn Dữ liệu Phòng trọ TP.HCM & Quy tắc Tuân thủ

**Cập nhật:** 2026-12-11  
**Phân hệ:** Automated Rental Listing Discovery & Moderation Pipeline (`/admin/listing-imports`, bảng `listing_import`)

---

## 1. Nguyên tắc Pháp lý & Kỹ thuật Bắt buộc

1. **Tuân thủ `robots.txt` và giới hạn tốc độ:** Mọi kết nối tự động đều đọc `/robots.txt` của tên miền đích, áp dụng độ trễ tối thiểu (`minDelayMs >= 3000ms` hoặc `Crawl-delay`) và giới hạn lô nhỏ (`<= 10` địa điểm mỗi lượt quét thử).
2. **Tuyệt đối không vượt rào chắn:** Không vượt CAPTCHA (Cloudflare Turnstile, reCAPTCHA, hCaptcha), không đăng nhập trái phép, không giả mạo trình duyệt để né cơ chế chống bot. Khi gặp HTTP `401 / 403 / 429` hoặc dấu hiệu thử thách anti-bot, hệ thống dừng ngay lập tức.
3. **Bảo vệ dữ liệu cá nhân & bản quyền:** Không sao chép ảnh của bên thứ ba, không sao chép văn bản mô tả dài, và tự động loại bỏ số điện thoại, email, liên kết cá nhân (Zalo/Facebook) khi chưa có quyền hợp pháp.
4. **Không tự động công khai:** Mọi bản ghi mới bắt buộc đi vào trạng thái `DISCOVERED` (`UNVERIFIED`) và phải vượt qua đủ 5 bước kiểm duyệt tuần tự bởi `ADMIN`:
   `DISCOVERED → PENDING_PERMISSION → PENDING_VERIFICATION → APPROVED → PUBLISHED` (hoặc `REJECTED`).
5. **Tách biệt dữ liệu:** Dữ liệu khám phá lưu riêng trong bảng `listing_import`, không trộn lẫn và không ghi đè 300 bản ghi mẫu `[DEMO]` hay dữ liệu phòng/hợp đồng/hóa đơn chính chủ của Chủ trọ.

---

## 2. Kết quả Kiểm tra Thực tế các Nguồn Dữ liệu tại TP.HCM

| Nguồn dữ liệu | Phương thức | Kiểm tra `robots.txt` & Kỹ thuật | Điều khoản tái sử dụng | Quyết định trên TrọMate |
|---|---|---|---|---|
| **OpenStreetMap Overpass API** (`overpass-api.de`, `openstreetmap.org`) | Open Data API (Overpass QL) | `overpass-api.de/robots.txt` đặt `Disallow: /api/` để ngăn spider tìm kiếm web lập chỉ mục endpoint, đồng thời công bố chính thức API `POST /api/interpreter` theo **Overpass Fair Use Policy** (`timeout <= 12s`, lô nhỏ `<= 10`, `User-Agent` định danh, giãn cách `>= 3s`). | **ODbL 1.0 (Open Database License)** — Cho phép sử dụng và phân phối lại khi ghi nguồn `© OpenStreetMap contributors (ODbL 1.0)`. | **ĐƯỢC PHÉP SỬ DỤNG (`OPEN_DATA_ATTRIBUTION`)** cho metadata địa điểm ký túc xá (`building=dormitory`) & tòa nhà căn hộ lưu trú (`tourism=apartment`, `building=apartments`) tại TP.HCM. Tự động lọc bỏ `phone`/`email`/`image`; giữ ở trạng thái chờ xác minh giá & phòng trống. |
| **Nguồn Đối tác / Chủ nhà cấp phép** (Partner Consent Feed) | Biểu mẫu / JSON đối tác gửi chủ động | Không quét web bên ngoài. | Văn bản đồng ý trực tiếp từ chủ trọ hoặc ban quản lý ký túc xá. | **ĐƯỢC PHÉP KHI CÓ BẰNG CHỨNG (`OWNER_CONSENT_GRANTED`)** và hoàn tất xác minh tình trạng phòng thực tế. |
| **Phongtro123.com** | Website phân loại thương mại | `robots.txt` (`HTTP 200`): `Disallow: /admincp`, `/api`, `*?paged=*`, `*?s=*`, `*?features=*`. | Quy chế hoạt động **cấm sao chép, tái xuất bản tin đăng, hình ảnh và thông tin liên hệ** khi chưa có sự đồng ý bằng văn bản. | **KHÔNG THU THẬP TỰ ĐỘNG (`METADATA_REFERENCE_ONLY`)**. Nếu quản trị viên nhập URL đối chiếu thì chỉ lưu URL & địa bàn chung, tự động lược bỏ tiêu đề quảng cáo/giá/tiện ích và **khóa chuyển sang `APPROVED` / `PUBLISHED`**. |
| **NhaTot.com / Chợ Tốt** | Website phân loại thương mại | `robots.txt` (`HTTP 200`): `Content-Signal: ai-train=no`; `Disallow: /user/`, `/*q=`, `/*seller_addr=`, `/*price=`. | Điều khoản sử dụng **nghiêm cấm bot trích xuất dữ liệu** và cấm đăng lại tin rao trên nền tảng khác. | **KHÔNG THU THẬP TỰ ĐỘNG (`METADATA_REFERENCE_ONLY`)**. Chặn quét tự động và khóa xuất bản. |
| **Batdongsan.com.vn** | Website phân loại thương mại | `robots.txt` (`HTTP 200`): `Crawl-delay: 10`; `Disallow: /*?cIds=`; có lớp bảo vệ Cloudflare anti-bot. | Điều khoản cấm sao chép dữ liệu bất động sản dưới mọi hình thức. | **CẤM TRUY CẬP BOT (`PROHIBITED`)**. Tuyệt đối không gửi truy vấn tự động, không vượt Cloudflare/CAPTCHA, khóa xuất bản. |
| **Mogi.vn** | Website phân loại thương mại | `robots.txt` (`HTTP 200`): `Disallow: /api/`, `/Property/`, `/MarketPrice/`, `/trang-ca-nhan/`. | `robots.txt` cấm trực tiếp `/Property/` và điều khoản cấm sao chép cơ sở dữ liệu. | **CẤM TRUY CẬP BOT (`PROHIBITED`)**. Bị chặn ngay từ tầng `robots.txt` & chính sách nguồn, khóa xuất bản. |

---

## 3. Cơ chế Chống Trùng 3 Lớp & Ngăn Tài khoản Giả

- **Chống trùng 3 lớp khi thu thập:**
  1. Chuẩn hóa `sourceUrl` (loại bỏ `utm_*`, `fbclid`, `gclid`, dấu `/` cuối).
  2. Cặp khóa duy nhất `(sourceName, externalListingId)`.
  3. Mã băm thuộc tính `dedupeFingerprint` (`SHA-256` của tiêu đề chuẩn hóa + quận/phường + mức giá làm tròn + diện tích).
- **Không tạo chủ trọ giả & không gắn nhãn xác minh ảo:**
  - Mọi bản ghi mới đều có `verificationStatus = UNVERIFIED`.
  - Khi một bản ghi hợp lệ đã đi hết 4 bước đầu và được `ADMIN` xuất bản sang `PUBLISHED`, bài đăng được đứng tên minh bạch bởi tài khoản `ADMIN` kiểm duyệt kèm dòng ghi nguồn dữ liệu (`attributionNote`), tuyệt đối không sinh tài khoản chủ trọ giả mạo.
